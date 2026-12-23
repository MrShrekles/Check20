/* The initiative strip across the top of the stage.

   A combatant can be loose (a name typed in) or tied to something on the map:
   a character by `charId`, a monster token by `itemId`. Tied ones show what
   they have left, or what they have taken, and clicking the chip brings the
   view to them. */

import { state, ui } from './state.js';
import { markCombatEnded } from './recovery.js';
import { $, esc, toast } from './dom.js';
import { addMsg, now, postNote } from './chat.js';
import { view, requestDraw } from './view.js';
import { woundsMax, checkTotal } from './character.js';
import { isPlayerMode, PLAYER_CHAR_ID } from './session.js';
import { d20 } from './dice.js';
import { monsterCheck, allMonsters } from './monsters.js';
import { statCheck } from './tokenstats.js';
import { revealWin } from './dock.js';
import { toEncounter, turnFromRoom } from './encounter.js';
import {
  itemForCombatant, itemsEverywhere, tickDurations, expiryLine, fightSummary,
} from './order.js';
import { turnKey, settleStances } from '../../scripts/check20/stances.js';
import { readableNotes, noteMark } from '../../scripts/check20/tokennotes.js';
import { applyInitClaim } from '../../scripts/check20/initclaim.js';
import { publishMyInit } from './sync.js';

/** The item for a combatant, on whichever scene it is. The order is
    table-wide, so a fight left on another page still shows its wounds and
    colours rather than going blank until you come back (D6). */
const itemFor = c => itemForCombatant(state, c);

/* Only a token on the page being looked at can be centred on or hovered. One
   on the shelf still reads its wounds; it just has nowhere here to point. */
const onThisPage = it => !!it && state.items.includes(it);

/** What the chip shows beside the name: wounds left, or damage taken. */
/* The colour beside a name, so the order and the map agree at a glance. */
function dotFor(c, it) {
  if (it?.color) return it.color;
  if (c.charId) {
    const ch = state.chars.find(x => x.id === c.charId);
    if (ch?.color) return ch.color;
  }
  return 'var(--teal-soft)';
}

/* B14b: the notes on the token, by the token note's reading rule (the
   Narrator's and the player's own), as one short mark with all of them in the
   hover. A player sees only the notes on their own token. */
function notePill(it) {
  const m = noteMark(readableNotes(it, isPlayerMode() || state.playerView, PLAYER_CHAR_ID));
  if (!m) return '';
  return `<span class="inote${m.player ? ' mine' : ''}" title="${esc(m.full)}">&#9998; ${esc(m.short)}</span>`;
}

/* The same rule the hover plate follows: a player reads their own character
   and nobody else's health. The order is on screen for everyone, so a wound
   count here would hand out exactly what the hover refuses. */
function statusPill(c) {
  // Player view is a preview, so it hides what a player session hides.
  const asPlayer = isPlayerMode() || state.playerView;
  if (c.charId) {
    if (asPlayer && c.charId !== PLAYER_CHAR_ID) return '';
    const ch = state.chars.find(x => x.id === c.charId);
    if (!ch?.res?.hp) return '';
    const left = ch.res.hp.current;
    return `<span class="ipill${left <= 0 ? ' out' : ''}" title="Wounds">${left}/${woundsMax(ch)}</span>`;
  }
  if (asPlayer) return '';
  const it = itemFor(c);
  if (!it) return '';
  /* A token given a wound ceiling reads the same way a character does, so the
     strip does not say "5/8 wounds" for the party and "−3" for the thing
     fighting them. Without a ceiling there is no total to show, so what it has
     taken is all there is to say. */
  if (it.hpMax > 0) {
    const left = Math.max(0, it.hpMax - (it.taken || 0));
    return `<span class="ipill${left <= 0 ? ' out' : ''}" title="Wounds">${left}/${it.hpMax}</span>`;
  }
  if (it.taken) return `<span class="ipill hurt" title="Damage taken">−${it.taken}</span>`;
  return '';
}

/* ---- ending a turn ----

   Two things a character does as they finish: drop Prone, or take Cover.
   Prone is a real Check20 condition and goes on the sheet. Cover is not in
   conditions.json at all, so it lives on the token as a flag rather than being
   invented as a condition — a made-up condition would show up in the picker,
   in the clearing rules and in Press On, all of which would be lying.

   Both are toggles, because a turn that ends standing up is as common as one
   that ends going down. */

/** Is this combatant prone, and can it be? */
function proneOf(c) {
  const ch = c.charId ? state.chars.find(x => x.id === c.charId) : null;
  if (ch) return (ch.conditions || []).includes('Prone');
  const it = itemFor(c);
  return !!it && (it.conditions || []).includes('Prone');
}

function toggleProne(c) {
  const ch = c.charId ? state.chars.find(x => x.id === c.charId) : null;
  const holder = ch || itemFor(c);
  if (!holder) return;
  holder.conditions ||= [];
  const i = holder.conditions.indexOf('Prone');
  if (i >= 0) holder.conditions.splice(i, 1); else holder.conditions.push('Prone');
}

const coverOf = c => !!itemFor(c)?.cover;

function toggleCover(c) {
  const it = itemFor(c);
  if (!it) return false;
  if (it.cover) delete it.cover; else it.cover = true;
  return true;
}

/** Bring the view to a combatant's token, keeping the zoom. */
function centreOn(it) {
  state.cam.x = view.W / 2 - it.x * state.cam.z;
  state.cam.y = view.H / 2 - it.y * state.cam.z;
  requestDraw();
}

/* A round is ten seconds, the same rule the companion uses so a phone and a
   laptop at one table agree on how long the fight has taken. Shown as seconds
   while it is short, then minutes, because "0.33 minutes" tells nobody
   anything and "20s" does. */
export const ROUND_SECONDS = 10;

export function elapsedLabel(round) {
  const secs = Math.max(0, (round - 1)) * ROUND_SECONDS;
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60), r = secs % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

/* ---- conditions that count down ----

   A new round takes one off every condition given a number of rounds, on
   every character and every token on every page — a fight on one scene does
   not stop the clock on a curse somebody carries into the next. What has run
   out is said in the chat; whether it comes off was decided when it was set,
   and the default is that it stays (see order.js).

   Only the narrator's table counts. A player's board is the narrator's,
   published, so a player counting too would count every round twice. */

let onConditionsChanged = () => { };
/** Told which characters a countdown took a condition off, so their sheet
    and the roster can be redrawn. main.js points this at them; importing the
    sheet here would be a cycle, since the sheet imports the order. */
export function setConditionsHook(fn) { onConditionsChanged = fn || (() => { }); }

function countDown(rounds) {
  if (isPlayerMode() || rounds <= 0) return;
  const holders = [...state.chars, ...itemsEverywhere(state)];
  const gone = tickDurations(holders, rounds);
  if (!gone.length) return;
  for (const g of gone) {
    // A token standing for a character carries no conditions of its own, so
    // the holder is either the character or a token with its own name.
    addMsg({ type: 'sys', text: expiryLine(g, g.holder.name || 'a token'), time: now() });
  }
  const chars = [...new Set(gone.filter(g => g.cleared && state.chars.includes(g.holder)).map(g => g.holder))];
  if (chars.length) onConditionsChanged(chars);
}

/* ---- stances (B11) ----

   A stance lasts until the start of its holder's next turn. Every path that
   moves the turn (Next, a turn ended on a phone, a board arriving, an order
   rolled or cleared) ends by drawing the order, so this runs from renderInit
   rather than from each of them. settleStances (scripts/check20/stances.js)
   drops only what was taken in an earlier turn, so running it on every draw
   does nothing the second time, and never takes a stance taken in the turn
   that is running.

   With no order, a stance taken in a fight ends with it, but only on the
   Narrator's table: a player's order arrives with the board, and before it
   does the order looks empty when the fight is not over. The line goes to
   the chat from the Narrator's table only, as a countdown's does. */
function settleStanceTurn() {
  const fighting = state.init.list.length > 0;
  if (!fighting && isPlayerMode()) return;
  const at = turnKey(state.init.round, state.init.turn, fighting);
  const entry = fighting ? playOrder()[state.init.turn] : null;
  // A player's own token carries PLAYER_CHAR_ID on their board, whatever the order says.
  const up = new Set((entry?.members || []).flatMap(c => [c.charId, itemFor(c)?.charId]).filter(Boolean));
  const touched = [];
  for (const ch of state.chars) {
    const r = settleStances(ch, at, { mine: up.has(ch.id), who: ch.name || 'Someone' });
    if (!r.dropped.length) continue;
    touched.push(ch);
    if (!isPlayerMode()) addMsg({ type: 'sys', text: r.line, time: now() });
  }
  // After this draw: the hook redraws the rail, which may draw the order again.
  if (touched.length) queueMicrotask(() => onConditionsChanged(touched));
}

/* ---- the end of a fight ----

   Posted when the order is cleared, and only if there was an order to clear.
   Rounds, the time they make, and who was on no wounds when it stopped — all
   counted, none of it judged. "Who won" is not on it, because the app cannot
   know; the haul is not on it either, because a fight's loot is rolled
   separately and nothing ties the two together. */
function postFightSummary() {
  const s = fightSummary(state.init, {
    char: c => (c.charId && state.chars.find(x => x.id === c.charId)) || null,
    item: itemFor,
  });
  if (!s) return;
  postNote({
    label: 'The fight is over',
    parts: [
      { label: 'Rounds', text: String(s.rounds) },
      { label: 'Time', text: `${elapsedLabel(s.rounds + 1)}, at ten seconds a round` },
      { label: 'Down', text: s.down.length ? s.down.join(', ') : 'Nobody' },
    ],
    text: `${s.rounds} round${s.rounds === 1 ? '' : 's'} · ${elapsedLabel(s.rounds + 1)}`
      + ` · down: ${s.down.length ? s.down.join(', ') : 'nobody'}`,
  });
}

/* ---- the order as it is played ----

   `state.init.list` is one entry per combatant, sorted by roll. What gets
   played can be shorter: with the setting on, every monster acts together at
   the best of their rolls, which is how the companion runs it and how most
   tables run it anyway — eight Brutes is one decision, not eight turns to
   click through.

   `state.init.turn` indexes THIS, not the raw list, so the two must always be
   built by the same function. Toggling the setting changes the length of the
   order, which is why `clampTurn()` exists. */

/* The opposition, for the setting that gives them one shared turn: anything
   in the order that is not one of the party. A custom token with a block the
   narrator wrote is as much an enemy as a Brute out of the book, and grouping
   only the book ones would split a mob down the middle for no reason the
   narrator could see. */
const isEnemy = c => {
  if (c.charId) return false;
  const it = itemFor(c);
  // `foe` is the marker a player's board gets for a hidden one (tokennote.js).
  return !!it && (!!it.monster || !!it.stat || !!it.foe);
};

/**
 * The order as it is played: a list of entries, each either one combatant or
 * the whole opposition acting at once.
 * @returns {{group: boolean, val: number, members: object[]}[]}
 */
export function playOrder() {
  const list = state.init.list;
  if (!state.settings?.groupEnemyTurns) {
    return list.map(c => ({ group: false, val: c.val, members: [c] }));
  }
  const foes = list.filter(isEnemy);
  if (foes.length < 2) return list.map(c => ({ group: false, val: c.val, members: [c] }));

  const rest = list.filter(c => !isEnemy(c)).map(c => ({ group: false, val: c.val, members: [c] }));
  // The opposition goes at the best roll any of them made.
  const val = Math.max(...foes.map(f => f.val || 0));
  const entry = { group: true, val, members: foes };
  const at = rest.findIndex(e => (e.val || 0) <= val);
  if (at === -1) rest.push(entry); else rest.splice(at, 0, entry);
  return rest;
}

/** Keep `turn` inside the order, whatever just changed its length. */
export function clampTurn() {
  const n = playOrder().length;
  if (!n) { state.init.turn = 0; return; }
  if (state.init.turn >= n) state.init.turn = 0;
  if (state.init.turn < 0) state.init.turn = 0;
}

/** Everything acting right now, as the refs a token is matched on. Used by the
    renderer to glow them: with the opposition grouped, that is all of them. */
export function currentTurnRefs() {
  const entry = playOrder()[state.init.turn];
  if (!entry) return [];
  return entry.members.map(c => ({ charId: c.charId, itemId: c.itemId }));
}

/* ---- the order on a phone ----

   The companion reads the order off the room document. These two are what
   sync.js calls to put it there and to hear a phone end its turn; the shape
   and the reasoning behind its types are in encounter.js. */

/** Whether the table can see a combatant's token at all. */
function hiddenFromTable(c) {
  const it = itemFor(c);
  if (!it) return false;
  // A token on another page is judged by that page's layers, not this one's.
  const layers = onThisPage(it) ? state.layers
    : (state.scenes.find(sc => sc.items?.includes(it))?.layers || []);
  if (it.narrator) return true;   // Narrator-only (B4)
  const L = layers.find(l => l.id === it.layerId);
  return !L || !L.visible || !!L.narrator;
}

export function encounterFields() {
  return toEncounter(state.init, playOrder(), {
    char: c => (c.charId && state.chars.find(x => x.id === c.charId)) || null,
    item: itemFor,
    hidden: hiddenFromTable,
  });
}

/** A turn ended on a phone. True if it changed the order, so it gets published. */
export function applyRoomTurn(data, last) {
  const t = turnFromRoom(data, last, playOrder().length);
  if (!t) return false;
  const passed = t.round - (state.init.round || 1);
  state.init.turn = t.turn;
  state.init.round = t.round;
  /* The phone posts whose turn it is, but not the round line Next posts here,
     so a fight run from both would lose its rounds in the log. */
  if (passed > 0) {
    addMsg({ type: 'round', round: t.round, elapsed: elapsedLabel(t.round), time: now() });
    countDown(passed);
  }
  renderInit();
  requestDraw();
  return true;
}

export function renderInit() {
  settleStanceTurn();
  wearPlayerControls();
  const wrap = $('initChips');
  wrap.innerHTML = '';

  const round = state.init.round || 1;
  if (state.init.list.length) {
    const label = document.createElement('div');
    label.className = 'iround';
    label.innerHTML = `<span>Round ${round}</span><span class="ielapsed"
      title="Ten seconds a round">${esc(elapsedLabel(round))}</span>`;
    wrap.appendChild(label);
  }

  clampTurn();
  playOrder().forEach((entry, i) => {
    const up = i === state.init.turn;

    /* The opposition as one card: the count and the roll they are all acting
       on, with their colours so you can see which of them it means. */
    if (entry.group) {
      const el = document.createElement('div');
      el.className = 'turncard foes' + (up ? ' turn' : '');
      const dots = entry.members.slice(0, 10)
        .map(m => `<span class="tcdot" style="background:${esc(dotFor(m, itemFor(m)))}"></span>`).join('');
      el.innerHTML = `
        <span class="tcorder">${up ? '▸' : i + 1}</span>
        <span class="tcfoes">${dots}${entry.members.length > 10 ? `<span class="gmore">+${entry.members.length - 10}</span>` : ''}</span>
        <span class="tcwho">The opposition <small>${entry.members.length}</small></span>
        <span class="iv">${entry.val}</span>
        ${up ? `<div class="turnacts">
          <button class="tstate end" data-state="end" title="End the opposition's turn">
            <svg viewBox="0 0 24 24"><path d="M5 12h12"/><path d="M13 7l5 5-5 5"/></svg>
            End turn
          </button>
        </div>` : ''}`;
      el.querySelector('[data-state]')?.addEventListener('click', ev => {
        ev.stopPropagation();
        $('initNext').click();
      });
      wrap.appendChild(el);
      return;
    }

    const c = entry.members[0];
    const el = document.createElement('div');
    const it = itemFor(c);
    el.className = 'turncard' + (up ? ' turn' : '') + (onThisPage(it) ? ' linked' : '');
    el.innerHTML = `
      <span class="tcorder">${up ? '▸' : i + 1}</span>
      <span class="tcdot" style="background:${esc(dotFor(c, it))}"></span>
      <span class="tcwho">${esc(c.name)}</span>
      ${notePill(it)}
      ${statusPill(c)}
      <span class="iv">${c.val}</span>
      <button class="x" title="Remove">&#10005;</button>
      ${up ? `<div class="turnacts">
        <button class="tstate${proneOf(c) ? ' on' : ''}" data-state="prone"
          title="${proneOf(c) ? 'Stand up' : 'Go prone: Disadvantage on ranged attacks, Advantage for melee against you'}">
          <svg viewBox="0 0 24 24"><path d="M3 17h18"/><path d="M6 17c2-4 5-6 9-6"/><circle cx="17" cy="9" r="2.2"/></svg>
          Prone
        </button>
        <button class="tstate${coverOf(c) ? ' on' : ''}" data-state="cover" ${it ? '' : 'disabled'}
          title="${it ? (coverOf(c) ? 'Leave cover' : 'Take cover behind something') : 'Only a token on the map can take cover'}">
          <svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.2-3.2 7.6-8 9-4.8-1.4-8-4.8-8-9V6z"/></svg>
          Cover
        </button>
        <button class="tstate end" data-state="end" title="End this turn">
          <svg viewBox="0 0 24 24"><path d="M5 12h12"/><path d="M13 7l5 5-5 5"/></svg>
          End turn
        </button>
      </div>` : ''}`;

    el.querySelectorAll('[data-state]').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation();
      const what = b.dataset.state;
      if (what === 'prone') {
        toggleProne(c);
        addMsg({ type: 'sys', text: `${c.name} ${proneOf(c) ? 'goes prone' : 'stands up'}.`, time: now() });
      } else if (what === 'cover') {
        if (!toggleCover(c)) return toast('Only a token on the map can take cover');
        addMsg({ type: 'sys', text: `${c.name} ${coverOf(c) ? 'takes cover' : 'leaves cover'}.`, time: now() });
      } else if (what === 'end') {
        return $('initNext').click();
      }
      renderInit();
      requestDraw();
    }));

    el.querySelector('.x').onclick = e => {
      e.stopPropagation();
      state.init.list = state.init.list.filter(x => x !== c);
      ui.hover = null;
      clampTurn();
      renderInit();
      requestDraw();
    };
    if (onThisPage(it)) {
      el.title = 'Bring the view to them';
      el.onclick = () => centreOn(it);
      el.addEventListener('mouseenter', () => { ui.hover = it; requestDraw(); });
      el.addEventListener('mouseleave', () => { if (ui.hover === it) ui.hover = null; requestDraw(); });
    }
    wrap.appendChild(el);
  });
}

/**
 * Add a combatant and keep the order highest-first.
 * @param {string} name
 * @param {number} val   the initiative roll
 * @param {{charId?: string, itemId?: string}} [ref]  what it is on the map
 */
/** A player set their own initiative (sync.js hands it here). True if the
    order changed. Whoever is up stays up, however the order reshuffles. */
export function takeInitClaim(uid, move, tok) {
  if (isPlayerMode()) return false;
  const upC = playOrder()[state.init.turn]?.members?.[0];
  if (!applyInitClaim(state.init, uid, move, tok)) return false;
  if (upC) {
    const i = playOrder().findIndex(e => e.members.includes(upC));
    if (i >= 0) state.init.turn = i;
  }
  const c = state.init.list.find(x => x.uid === uid);
  if (c) toast(`${c.name} set their initiative: ${c.val}`);
  renderInit();
  requestDraw();
  return true;
}

/* A player's window: Add becomes "Set mine", and Next and Clear go, since a
   player's order is the Narrator's, published (2026-12-23). */
function wearPlayerControls() {
  const player = isPlayerMode();
  $('initName').hidden = player;
  $('initVal').placeholder = player ? 'Yours' : 'Init';
  $('initAdd').textContent = player ? 'Set mine' : 'Add';
  $('initAdd').title = player ? 'Your initiative, into the order for everyone' : '';
  $('initNext').closest('.initacts').hidden = player;
  if (player && document.activeElement !== $('initVal')) {
    const mine = state.init.list.find(c => c.charId === PLAYER_CHAR_ID || itemFor(c)?.charId === PLAYER_CHAR_ID);
    $('initVal').value = mine ? mine.val : '';
  }
}

export function addCombatant(name, val, ref = {}) {
  state.init.list.push({ name, val, ...ref });
  state.init.list.sort((a, b) => b.val - a.val);
  state.init.round ||= 1;
}

/* Everything selected that can take a turn. A drawing cannot, and neither can
   a lamp — but every TOKEN can, including one with nothing written on it.

   That last part used to be a refusal: a token with no character and no book
   entry was skipped, so a narrator who had dropped three markers for a mob
   could not put them in the order at all. Whether a crate gets a turn is the
   narrator's ruling, not the app's; a token with nothing to add just rolls a
   flat d20, which is exactly what a hand and a die would do.

   Anything already in the order is left alone rather than added twice. This is
   the payoff for the marquee: drag a box round the fight and roll for all of
   it at once, instead of opening ten cards. */
function selectedCombatants() {
  const picked = new Set(ui.sel.group);
  if (ui.sel.item) picked.add(ui.sel.item);
  const inOrder = new Set(state.init.list.flatMap(c => [c.charId, c.itemId].filter(Boolean)));

  return [...picked].filter(it =>
    it.kind === 'token'
    && !inOrder.has(it.charId)
    && !inOrder.has(it.id));
}

/**
 * What a token rolls to go into the order, and why.
 *
 * A character rolls Agility. A book monster rolls its Physical check. A custom
 * token rolls the Physical half of its own block, and one with no block rolls
 * flat — a d20 and nothing added, rather than being turned away.
 */
function initiativeFor(it) {
  if (it.charId) {
    const ch = state.chars.find(c => c.id === it.charId);
    if (ch) return { name: ch.name || it.name || 'Unnamed', mod: checkTotal(ch, 'agi'), ref: { charId: ch.id } };
  }
  if (it.monster) {
    const m = allMonsters().find(x => x.name === it.monster);
    const mod = m ? monsterCheck(m, 'check_physical') : (it.pl || 0);
    return { name: it.name || it.monster, mod, ref: { itemId: it.id } };
  }
  if (it.kind !== 'token') return null;
  return {
    name: it.name || 'Token',
    mod: it.stat ? statCheck(it.stat, 'physical') : 0,
    ref: { itemId: it.id },
  };
}

/** Roll every selected token into the order in one go. */
export function rollSelectedIntoOrder() {
  const picked = selectedCombatants();
  if (!picked.length) {
    toast(ui.sel.group.length || ui.sel.item
      ? 'Those are already in the order, or cannot take a turn'
      : 'Select some tokens first. Drag a box round them');
    return;
  }
  const added = [];
  let count = 0;
  for (const it of picked) {
    const who = initiativeFor(it);
    if (!who) continue;
    const roll = d20() + who.mod;
    addCombatant(who.name, roll, who.ref);
    // The line goes to the room; a token the table cannot see is left off it.
    if (!hiddenFromTable(who.ref)) added.push(`${who.name} ${roll}`);
    count++;
  }
  if (!count) return;
  state.init.turn = 0;
  if (added.length) addMsg({ type: 'sys', text: `Initiative: ${added.join(', ')}.`, time: now() });
  // Rolling a fight into the order is a reason to be looking at the order.
  revealWin('init');
  renderInit();
  requestDraw();
  toast(`${count} into the order`);
}

export function initInitiative() {
  $('initAdd').onclick = () => {
    if (isPlayerMode()) {
      const v = $('initVal').value.trim();
      if (v === '') return;
      const me = state.chars.find(c => c.id === PLAYER_CHAR_ID);
      if (publishMyInit(+v, me?.name || '')) toast('Initiative sent to the table');
      else toast('Join the room first');
      return;
    }
    const n = $('initName').value.trim();
    if (!n) return;
    addCombatant(n, +$('initVal').value || 0);
    $('initName').value = ''; $('initVal').value = '';
    renderInit();
  };
  $('initNext').onclick = () => {
    const order = playOrder();
    if (!order.length) return;
    const next = (state.init.turn + 1) % order.length;
    // Back at the top of the order is a new round.
    if (next === 0) {
      state.init.round = (state.init.round || 1) + 1;
      addMsg({ type: 'round', round: state.init.round, elapsed: elapsedLabel(state.init.round), time: now() });
      countDown(1);
    }
    state.init.turn = next;
    const entry = order[next];
    const grouped = entry.group;
    const up = entry.members[0];
    /* Whose turn it is is the thing you look for when you glance back at the
       log, so it is a card rather than a line of prose, and the party and the
       opposition are told apart at a glance.

       The card goes to the room, so a combatant whose token the table cannot
       see is posted as ??? — the order on the phones already hides it that
       way, and naming it here would hand out what the map is keeping back.
       The narrator still gets the real name in the toast below. */
    const masked = !grouped && hiddenFromTable(up);
    const shown = masked ? '???' : up.name;
    addMsg({
      type: 'turn',
      who: grouped ? `The opposition · ${entry.members.length}` : shown,
      // The companion's turn line reads `name`, and the phones see this too.
      name: grouped ? 'Enemy Turn' : shown,
      side: grouped ? 'enemy' : up.charId ? 'party' : up.itemId ? 'enemy' : 'other',
      // A token's colour would point at it on the map, so a hidden one gets the plain dot.
      color: masked ? '#888888' : dotFor(up, itemFor(up)),
      round: state.init.round || 1,
      time: now(),
    });
    /* A toast as well as the chat line: whoever is up is usually looking at
       the map, not the log, and the token's glow only says where, not that it
       has just changed. Bring the view to them too — but not for the whole
       opposition, since there is no single "them" to bring it to. */
    toast(grouped ? `The opposition is up · ${entry.members.length}` : `${up.name} is up`);
    if (!grouped) {
      const it = itemFor(up);
      if (onThisPage(it)) centreOn(it);
    }
    renderInit();
    requestDraw();
  };
  $('initClear').onclick = () => {
    // Read before it is wiped: the card is about the order being cleared.
    if (!isPlayerMode()) postFightSummary();
    // clearedAt: a player's initiative from before this does not come back (initclaim.js).
    state.init = { list: [], turn: 0, round: 1, clearedAt: Date.now() };
    ui.hover = null;
    // Clearing the order is the end of a fight, which is what Press On waits
    // for. Nothing else in the app knows a combat happened.
    markCombatEnded(state.chars);
    renderInit();
  };
}
