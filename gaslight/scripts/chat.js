/* The chat log, the Check20 roller and the raw dice buttons.

   Messages use the website's field names so they can be bridged to a room's
   chat later without translation:
     { type: 'roll', charName, label, total, mod, rollType, rollNote, conditions, time }
     { type: 'dice', charName, label, notation, total, faces, bonus, time }
     { type: 'msg',  charName, text, time }
     { type: 'sys',  text, time }
   Older saves used { kind, who, formula, detail }; those still render. */

import { state, ui } from './state.js';
import { requestDraw } from './view.js';
import { $, esc, toast } from './dom.js';
import { drawCard } from './rollcards.js';
import { reactable } from '../../scripts/check20/cards.js';
import { rollMessage, diceMessage } from '../../scripts/check20/tray.js';
import { parsePoll, vote } from './polls.js';
import { switchTab } from './tabs.js';
import { notifyMessage } from './notify.js';
import { isPlayerMode, session } from './session.js';
import { chatLogText, chatLogFileName, trimChat, CHAT_SHOW } from '../../scripts/check20/chatlog.js';
import { archiveLines, archivedLines } from './chatarchive.js';
import { canSend, banMessage, passesFilter, underRateLimit, initBanNotice, initReports } from './moderation.js';
import { removeRoomMessage } from './chatsync.js';
import { takeScene, takenText } from '../../scripts/check20/loyalty.js';
import {
  reactionEmoji, ANIMS, chipsOf, reacted, myUid,
  sendReaction, broadcastAnim,
} from './reactions.js';

/* Something that wants a look at every posted message without chat having to
   know about it — the damage tables' auto-roll, for one. */
/* Everything that wants to hear about a posted message.

   This was a single callback with a first-come winner, which the README
   flagged as fine until there was a second caller. The damage tables' auto-roll
   was the first; the room's chat is the second, and a silent replacement would
   have turned off auto-rolling the moment sync arrived. */
const postHooks = [];
export const addPostHook = fn => { postHooks.push(fn); };
const postHook = m => { for (const fn of postHooks) fn(m); };

export const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* How much of the log is in the page at once. The rest is still in state and
   still saved; it is just not built into the DOM until asked for, because a
   campaign's worth of cards is thousands of elements nobody is looking at. */
const WINDOW = CHAT_SHOW;

/* The screen keeps the last few hundred messages (R12). What passes the
   ceiling is moved to the full log (chatarchive.js), not lost: Settings hands
   the whole of it back as a file. Called wherever messages are added. */
export function trimLog() {
  const gone = trimChat(state.chat);
  if (!gone.length) return false;
  archiveLines(session.room, gone);
  paintLog();
  return true;
}

/** The whole log as a text file: what was moved out, then what is on screen. */
export async function downloadFullLog() {
  const old = await archivedLines(session.room);
  const all = [...old, ...state.chat];
  if (!all.length) return toast('Nothing in the chat to save yet');
  const day = new Date();
  const text = chatLogText(all, {
    title: session.room ? `Full chat log, room ${session.room}` : 'Full chat log',
    date: day.toLocaleDateString(),
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = chatLogFileName(session.room, day).replace(/^session-/, 'chatlog-');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`${all.length} messages saved`);
}

/** Build the log from the last `count` messages, with a way back to the rest. */
export function paintLog(count = WINDOW) {
  const log = $('chatlog');
  const all = state.chat;
  const shown = Math.min(count, all.length);
  const from = all.length - shown;

  log.innerHTML = '';
  if (from > 0) {
    const more = document.createElement('button');
    more.className = 'chatmore';
    more.type = 'button';
    more.textContent = `Show ${Math.min(WINDOW, from)} earlier of ${from}`;
    more.addEventListener('click', () => {
      paintLog(shown + WINDOW);
      log.scrollTop = 0;
    });
    log.appendChild(more);
  }
  for (let i = from; i < all.length; i++) log.appendChild(renderMsg(all[i], i));
  log.scrollTop = log.scrollHeight;
}

export function addMsg(m) {
  state.chat.push(m);
  const log = $('chatlog');
  log.appendChild(renderMsg(m, state.chat.length - 1));
  // A roll you just made is worth seeing straight away. Switch first: a hidden
  // pane has no height to scroll (switchTab also lands on the newest line).
  if (['roll', 'dice', 'table', 'note'].includes(m.type)) switchTab('chat');
  log.scrollTop = log.scrollHeight;
  notifyMessage(m);
  postHook(m);
  trimLog();
}

/* ---- reactions ----

   A row under every message somebody could react to. It is not under a system
   line or a round marker: those are the log talking to itself, and a thumbs-up
   on "Round 4" says nothing.

   The chips are always there once somebody has pressed one; the ＋ appears on
   hover, so a log nobody has reacted to is as clean as it ever was. That is
   the whole trick to borrowing the companion's flavour without its clutter -
   the flavour is opt-in and the quiet state is the default. Which messages
   take one is the shared model's `reactable()`, so it matches the phone. */

function reactionBar(m) {
  const uid = myUid();
  const chips = chipsOf(m).map(c =>
    `<button class="rchip${reacted(m, c.emoji, uid) ? ' mine' : ''}" type="button"
      data-react="${esc(c.emoji)}" title="${c.count} ${c.count === 1 ? 'person' : 'people'}"
      >${esc(c.emoji)}<b>${c.count}</b></button>`).join('');

  return `
    <div class="rbar">
      <div class="rchips">${chips}</div>
      <button class="radd" type="button" data-react-open title="React">+</button>
      <div class="rpick" hidden>
        ${reactionEmoji().map(e =>
      `<button class="rpickbtn" type="button" data-react="${esc(e)}">${esc(e)}</button>`).join('')}
      </div>
    </div>`;
}

/* The six animations, offered only on a message that is nothing but emoji.

   That restraint is the companion's and it is right: an animation is a thing
   the emoji does, so there has to be an emoji for it to happen to. Offering it
   on a paragraph would mean animating the paragraph. */
const animBar = () => `
  <div class="ranim">
    ${ANIMS.map(([a, e]) =>
  `<button class="ranimbtn" type="button" data-anim="${a}" title="${a}">${e}</button>`).join('')}
  </div>`;

export function renderMsg(m, i = -1) {
  const d = document.createElement('div');
  const type = m.type || m.kind;
  d.className = 'msg';
  if (m.rid) d.dataset.rid = m.rid;
  // Where this row sits in the log, for anything that has to find the message
  // again from a click. The delete button already relied on it.
  if (i >= 0) d.dataset.i = String(i);

  /* Every type either app posts is drawn by the shared card model
     (scripts/check20/cards.js, through rollcards.js), so a phone weapon
     attack or a narrator's recovery card reads the same here as there.

     A plain message marks who is speaking - a diamond on the narrator as
     themselves - and one that is nothing but emoji is drawn big, with the
     animation bar under it. */
  const { model, html } = drawCard(m, { uid: myUid(), emojiTools: animBar() });
  if (model.kind === 'sys') d.classList.add('sys');
  d.classList.toggle('narrating', model.narrating);
  d.innerHTML = html;

  /* The reaction row goes on last, so every card above gets one without each
     of them having to remember to ask. */
  if (reactable({ type })) d.insertAdjacentHTML('beforeend', reactionBar(m));

  /* Report, the companion's own control and flow (chat-cards.js): a
     narrator's, for somebody else's message that came from the room. Players
     do not get one, as on the phone - a flag beside the reaction button made
     misfires easy and invited misuse. */
  if (!isPlayerMode() && m.rid && m.uid && m.uid !== myUid()
    && typeof globalThis.buildReportControl === 'function') {
    d.insertAdjacentHTML('beforeend', globalThis.buildReportControl(m.rid));
  }

  /* The narrator can take a message back out of the log — a misfired roll, a
     handout sent to the wrong table. Players cannot: the log is the record.
     The index is the handle, which holds because a delete repaints the log
     and anything new is only ever appended. */
  if (i >= 0 && !isPlayerMode()) {
    const del = document.createElement('button');
    del.className = 'msgdel';
    del.type = 'button';
    del.title = 'Delete this message';
    del.dataset.msgdel = String(i);
    del.textContent = '×';
    d.appendChild(del);
  }
  return d;
}

/**
 * Roll a Check20 check and post it.
 * @param {object} o
 * @param {string} o.charName  who is rolling
 * @param {string} o.label     what is being rolled, e.g. "Agility"
 * @param {number} o.mod       the full modifier
 * @param {string} [o.rollType]  'flat' | 'adv' | 'dis'
 * @param {string[]} [o.conditions]  conditions active at the moment of rolling
 * @param {boolean} [o.attack]  flags a miss as provokable
 * @param {{formula: string, type?: string}} [o.damage]  rolled alongside, on one card
 */
export function rollCheck(o) {
  /* The message is built by the shared rollMessage(), which the phone's tray
     calls too: one shape, one set of dice. It carries the spell or feature's
     own words as `note`; `noteFor` is a note that depends on the total, which
     only exists once the dice have landed - Recover Mana says how much it got
     back on the same card as the roll. */
  const msg = { ...rollMessage(o), time: now() };
  addMsg(msg);
  return msg;
}

/**
 * Send a piece of text to the table: a monster feature, a spell's effect, a
 * handout. Any formulas travel with it as buttons.
 * @param {{charName?: string, label?: string, text: string, tags?: string[], rolls?: string[]}} o
 */
export function postNote(o) {
  const msg = {
    type: 'note',
    charName: o.charName || '',
    label: o.label || '',
    /* `parts` is a note made of named pieces — a feature and each upgrade it
       carries. `text` is still there for everything that sends plain prose,
       and for logs saved before this existed. */
    parts: o.parts?.length ? o.parts.map(p => ({ label: p.label || '', text: String(p.text || '') })) : undefined,
    text: String(o.text || ''),
    tags: o.tags?.length ? [...o.tags] : undefined,
    rolls: o.rolls?.length ? [...o.rolls] : undefined,
    takes: o.takes || undefined,
    time: now(),
  };
  addMsg(msg);
  return msg;
}

/** Roll a raw NdM+K formula and post it. Returns null if it does not read. */
export function rollDice({ charName = '', label = '', formula }) {
  const r = diceMessage({ charName, label, formula });
  if (!r) {
    addMsg({ type: 'sys', text: `Could not read "${formula}". Try NdM+K, like 2d6+3.`, time: now() });
    return null;
  }
  const msg = { ...r, time: now() };
  addMsg(msg);
  return msg;
}

export function renderSpeakers() {
  const sel = $('speaker');
  const cur = sel.value;
  /* "Narrator" is the Narrator's voice. A player speaks as their characters,
     or by their own name until they have one: offered "Narrator" they could
     post as the Narrator, and a whisper reply read "Narrator answered". */
  const names = state.chars.filter(c => c.name).map(c => c.name);
  const own = isPlayerMode() ? (names.length ? [] : [window.__arc?.user?.displayName || 'Player']) : ['Narrator'];
  sel.innerHTML = [...own, ...names].map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
}

/* Play an animation on one message's big emoji.

   Exported, because the room's listener calls it when somebody else presses a
   button on their phone. Refuses to start a second one on an emoji already
   mid-animation: two transforms on one element is a stutter, not two
   animations. */
export function playAnim(rid, anim) {
  const el = $('chatlog').querySelector(`[data-rid="${CSS.escape(rid)}"] .c20-bigemoji`);
  if (!el || [...el.classList].some(c => c.startsWith('anim-'))) return;
  const cls = `anim-${anim}`;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

/* The token a message is about, if there is one.

   Matched by NAME, because a name is all a message carries: a chat line is
   written by a speaker rather than by a character id, and a line arriving from
   a phone has a name and nothing else. So the loose match is the only one that
   works for both, and its worst case - two characters called Vex - lights the
   wrong Vex, which is visible and harmless.

   A system line or a round marker names nobody and lights nothing, and neither
   does the narrator talking as themselves. */
function tokenFor(m) {
  const who = String(m?.charName ?? m?.who ?? '').trim().toLowerCase();
  if (!who || who === 'narrator') return null;
  const ch = state.chars.find(c => String(c.name || '').trim().toLowerCase() === who);
  return state.items.find(i => i.kind === 'token'
    && (ch ? i.charId === ch.id : String(i.name || '').trim().toLowerCase() === who)) || null;
}

/* The message a clicked control belongs to.

   By the index the row was painted with, not by counting rows in the DOM: the
   log is a window onto the tail of `state.chat` and "Show earlier" moves where
   that window starts, so counting would be right only while the window happens
   to be at its default size. The index is already on the element because the
   narrator's delete button needed exactly the same answer. */
function msgOf(el) {
  const at = +el.closest('.msg')?.dataset.i;
  return Number.isInteger(at) && at >= 0 ? state.chat[at] || null : null;
}

/* A loyalty scene's "take it": the named character's own sheet. A player may
   only press it for the sheet they have open. */
async function takeLoyalty(forName, takes) {
  const { activeCharacterId, refreshSheet } = await import('./sheet.js');
  const named = state.chars.filter(c => String(c.name || '').trim().toLowerCase() === forName.trim().toLowerCase());
  const ch = isPlayerMode() ? named.find(c => c.id === activeCharacterId()) : named[0];
  if (!ch) return toast(`${forName} takes this on their own sheet.`);
  const done = takeScene(ch, takes, forName);
  if (!done) return toast(`${forName} has already taken this scene.`);
  toast(takenText(done));
  refreshSheet(ch);
  (await import('./sync.js')).publishSoon();
}

export function initChat() {
  // Formulas sent over with a note stay rollable in the log.
  $('chatlog').addEventListener('click', async e => {
    /* ---- polls ---- */
    const opt = e.target.closest('[data-c20="vote"]');
    if (opt) {
      const m = msgOf(opt);
      if (!m) return;
      await vote(m, opt.dataset.choice, myUid());
      const keep = $('chatlog').scrollTop;
      paintLog();
      $('chatlog').scrollTop = keep;
      return;
    }

    /* ---- reactions ---- */
    const open = e.target.closest('[data-react-open]');
    if (open) {
      const pick = open.parentElement.querySelector('.rpick');
      const wasShut = pick.hidden;
      // One picker at a time, or the log fills with open palettes.
      for (const p of $('chatlog').querySelectorAll('.rpick')) p.hidden = true;
      pick.hidden = !wasShut;
      return;
    }
    const react = e.target.closest('[data-react]');
    if (react) {
      const m = msgOf(react);
      if (!m) return;
      sendReaction(m, react.dataset.react);
      for (const p of $('chatlog').querySelectorAll('.rpick')) p.hidden = true;
      /* Repaint rather than patch the one chip: a reaction changes the row's
         width and may remove a chip entirely, and the row is six elements. */
      const keep = $('chatlog').scrollTop;
      paintLog();
      $('chatlog').scrollTop = keep;
      return;
    }
    const anim = e.target.closest('[data-anim]');
    if (anim) {
      const m = msgOf(anim);
      const rid = m?.rid;
      // Locally first, so it plays whether or not there is a room to tell.
      if (rid) {
        playAnim(rid, anim.dataset.anim);
        broadcastAnim(rid, anim.dataset.anim);
      } else {
        const el = anim.closest('.msg')?.querySelector('.c20-bigemoji');
        if (el && ![...el.classList].some(c => c.startsWith('anim-'))) {
          const cls = `anim-${anim.dataset.anim}`;
          el.classList.add(cls);
          el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
        }
      }
      return;
    }

    const del = e.target.closest('[data-msgdel]');
    if (del) {
      const i = +del.dataset.msgdel;
      if (Number.isInteger(i) && i >= 0 && i < state.chat.length) {
        const [gone] = state.chat.splice(i, 1);
        paintLog();
        /* A line from the room is on every phone too. Taken out only here, it
           came back for everyone else and stayed. */
        if (gone?.rid) {
          removeRoomMessage(gone.rid).then(done => {
            if (!done) toast('Removed here, but the room still has it. Are you still connected?');
          });
        }
      }
      return;
    }
    /* Show more on a long card is chat-cards.js's document-wide handler, which
       this page loads; answering it here too would fold it straight back. */
    const take = e.target.closest('[data-c20="loytake"]');
    if (take) return takeLoyalty(take.dataset.for, JSON.parse(take.dataset.take));
    const b = e.target.closest('[data-c20="roll"]');
    if (!b) return;
    rollDice({ charName: b.dataset.who || '', label: b.dataset.label || 'Effect', formula: b.dataset.formula });
  });

  /* ---- pointing at a line points at the creature ----

     The log is a list of things people did, and almost every line names who
     did it. Hovering one lights their token on the map, exactly as hovering a
     chip in the initiative order does - same `ui.hover`, same ring, so there
     is one way of saying "this one" and it works from both places.

     It answers the question a log actually raises: somebody rolled a 19 four
     lines ago and you have no idea which of the six circles that was. */
  const log = $('chatlog');

  log.addEventListener('mouseover', e => {
    const wrap = e.target.closest('.msg');
    const it = wrap ? tokenFor(msgOf(wrap)) : null;
    if (it === ui.hover) return;
    ui.hover = it;
    requestDraw();
  });

  log.addEventListener('mouseleave', () => {
    if (!ui.hover) return;
    ui.hover = null;
    requestDraw();
  });

  // Anywhere else shuts an open picker, which is what every palette does.
  document.addEventListener('click', e => {
    if (e.target.closest('.rbar')) return;
    for (const p of $('chatlog').querySelectorAll('.rpick:not([hidden])')) p.hidden = true;
  });

  const speaker = () => $('speaker').value;

  /* Enter sends, Shift+Enter is a new line — the box holds several now, and a
     narrator reading out a paragraph should not have to send it in pieces. */
  $('chatInput').addEventListener('keydown', async function (e) {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    const v = this.value.trim(); if (!v) return;

    /* The companion's three checks, in its order, and only on what somebody
       typed. Rolls the app posts by itself — a group card rolling eight Brutes
       into the order — are not chatter and are not counted, or a narrator
       would hit the limit by running a fight. A blocked message keeps its
       text unless the filter caught it, so a mute or a burst costs nothing to
       retry. See moderation.js. */
    if (!canSend()) { toast(banMessage() || 'You cannot send messages right now.'); return; }
    this.value = '';
    if (!(await passesFilter(v, speaker()))) return;
    if (!underRateLimit()) {
      this.value = v;
      toast('You are sending messages too fast - wait a few seconds and try again.');
      return;
    }
    let m;
    if (/^\/poll\b/i.test(v)) {
      /* The narrator's, as it is on the website. A player asking the table
         something just asks it. */
      const poll = isPlayerMode() ? null : parsePoll(v);
      if (!poll) {
        this.value = v;
        toast(isPlayerMode() ? 'Only the narrator can start a poll.' : 'A poll is /poll Question | One answer | Another');
        return;
      }
      addMsg({ ...poll, charName: 'Narrator', isNarrator: true, time: now() });
    } else if (m = v.match(/^\/(c|check)\s+([+-]?\d+)\s*(adv|dis)?/i)) {
      const mod = +m[2];
      rollCheck({ charName: speaker(), label: `Check ${mod >= 0 ? '+' : ''}${mod}`, mod, rollType: m[3] ? m[3].toLowerCase() : 'flat' });
    } else if (m = v.match(/^\/(r|roll)\s+(.+)/i)) {
      rollDice({ charName: speaker(), formula: m[2] });
    } else {
      addMsg({ type: 'msg', charName: speaker(), text: v, time: now() });
    }
  });

  initBanNotice('chatInput');
  initReports(rid => (rid ? state.chat.find(x => x.rid === rid) : null) || null);

  /* The dice tray is shut until asked for. */
  $('diceToggle').addEventListener('click', () => {
    const tools = $('chatTools');
    const open = tools.hidden;
    tools.hidden = !open;
    $('diceToggle').setAttribute('aria-expanded', String(open));
  });

  /* Save log: the chat as a text file, a record of the session to keep. */
  $('saveLogBtn')?.addEventListener('click', () => {
    if (!state.chat.length) return toast('Nothing in the chat to save yet');
    const day = new Date();
    const text = chatLogText(state.chat, {
      title: session.room ? `Session log, room ${session.room}` : 'Session log',
      date: day.toLocaleDateString(),
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = chatLogFileName(session.room, day);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('dicebtns').addEventListener('click', e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    rollDice({ charName: speaker(), label: 'd' + b.dataset.d, formula: '1d' + b.dataset.d });
  });

  $('modUp').onclick = () => { const i = $('checkMod'); i.value = +i.value + 1; };
  $('modDown').onclick = () => { const i = $('checkMod'); i.value = +i.value - 1; };
  $('rollCheckBtn').onclick = () => {
    const mod = +$('checkMod').value || 0;
    rollCheck({ charName: speaker(), label: `Check ${mod >= 0 ? '+' : ''}${mod}`, mod, rollType: $('checkAdv').value });
  };
}
