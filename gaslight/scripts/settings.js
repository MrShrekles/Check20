/* The settings menu, top right.

   Two kinds of setting sit in here, stored differently:

     per viewer   the theme, in localStorage — your screen, your choice
     per table    state.settings, saved with the table, so the narrator sets it
                  once for the room

   Dark is the standard, which is why the theme lives in here rather than on
   the toolbar. Players see the appearance half only; the rest is the
   narrator's call for the room. */

import { $, esc, toast } from './dom.js';
import { state, SETTING_DEFAULTS } from './state.js';
import { session } from './session.js';
import { inTheRoom } from './sync.js';
import { inviteUrl } from './rooms.js';
import { reactionEmoji, setReactionEmoji, DEFAULT_REACTION_EMOJI } from './reactions.js';
import { paintLog, downloadFullLog } from './chat.js';
import {
  meter, resetMeter, onMeter, limitFor, usedFraction, perHour, hoursLeft,
  perScreen, resetsAt,
} from './quota.js';
import { renderInit } from './initiative.js';
import {
  applyTheme, currentTheme, applyTextSize, currentTextSize, TEXT_SIZES,
} from './theme.js';
import { isPlayerMode } from './session.js';
import { saveTable, loadTable } from './persistence.js';
import { requestDraw } from './view.js';
import { moodOff, setMoodOff } from '../../scripts/check20/mood.js';
import { refreshMood } from './mood.js';
import { fadeSheetOn, setFadeSheet } from './sheetfade.js';
import { openGallery } from './gallery.js';
import {
  condFxEnabled, setCondFxEnabled, reducedMotion, onReducedMotionChange,
} from './condfx.js';

export const settings = () => (state.settings ||= { ...SETTING_DEFAULTS });

let open = false;

function appearanceGroup() {
  return `
    <div class="setgroup">
      <h4>Appearance</h4>
      <div class="setrow">
        <label>Theme</label>
        <div class="subtabs setseg">
          <button type="button" data-theme="dark" class="${currentTheme() === 'dark' ? 'on' : ''}">Dark</button>
          <button type="button" data-theme="light" class="${currentTheme() === 'light' ? 'on' : ''}">Light</button>
        </div>
      </div>
      <div class="setrow">
        <label>Text size</label>
        <div class="subtabs setseg">
          ${TEXT_SIZES.map(([label, v]) => `
            <button type="button" data-fs="${v}"
              class="${Math.abs(currentTextSize() - v) < .001 ? 'on' : ''}">${label}</button>`).join('')}
        </div>
      </div>
      <p class="sethint">Scales every word in the app — chat, the sheet, the
        monster book. Panels keep their width, so a larger size fits fewer
        words on a line. The map is not affected; use the zoom for that.</p>
      <div class="setrow">
        <label>Reactions</label>
        <input class="setemoji" data-emoji value="${esc(reactionEmoji().join(' '))}"
          placeholder="${esc(DEFAULT_REACTION_EMOJI.join(' '))}"
          title="The emoji the + offers on a chat message. Type any you like.">
      </div>
      <p class="sethint">The eight the <b>+</b> offers on a message. Type your own
        &mdash; a table that reacts mostly with a rat should have the rat.
        Anything that is not an emoji is ignored, and emptying it puts the
        defaults back. Reacting is not limited to these: a reaction from a
        phone counts here whatever it is.</p>
      <label class="setcheck">
        <input type="checkbox" data-condfx ${condFxEnabled() ? 'checked' : ''}>
        <span>Show conditions on the token</span>
      </label>
      <p class="sethint">Bleeding drips, Prone lies down, Invisible and Intangible
        turn to a dashed ghost. Off, the pips under a token carry its conditions
        on their own.${reducedMotion()
    ? ' Your system asks for less motion, so they are drawn holding still.' : ''}</p>
      <label class="setcheck">
        <input type="checkbox" data-fadesheet ${fadeSheetOn() ? 'checked' : ''}>
        <span>Fade the sheet while using the map</span>
      </label>
      <p class="sethint">When you pan, zoom, drag a token or draw, the sheet window
        goes faint and lets the pointer through, and comes back a moment after
        you let go. Off, it stays solid.</p>
      <label class="setcheck">
        <input type="checkbox" data-moodon ${moodOff() ? '' : 'checked'}>
        <span>Wear the table's mood</span>
      </label>
      <p class="sethint">The colours the Narrator sets for a scene, on the frame
        and at the edges of the screen. Off, this browser keeps its own; the
        Companion on this device follows the same choice.</p>
      <p class="sethint">All of these are yours alone, kept in this browser.</p>
    </div>`;
}

/* The table as a file.

   These were two buttons in the top bar, which made them look like something
   you reach for during play. You do not: the autosave writes every two seconds
   and the table comes back on its own. A file is for moving a table to another
   machine, or keeping a copy before you do something drastic. */
function fileGroup() {
  return `
    <div class="setgroup">
      <h4>This table</h4>
      <div class="setrow">
        <button class="tbbtn" data-file="save">Save to a file</button>
        <button class="tbbtn" data-file="load">Load a file</button>
      </div>
      <p class="sethint">Your table is kept in this browser as you play, so
        these are for moving it somewhere else or keeping a copy before
        something drastic. A local map does not travel with the file — the
        scene will open without it on another machine.</p>
      <div class="setrow">
        <button class="tbbtn" data-chatlog>Download full chat log</button>
      </div>
      <div class="setrow">
        <button class="tbbtn" data-gallery>Stored images</button>
      </div>
      <p class="sethint">Every map, prop and token picture kept in this browser, with
        its size and what uses it. Delete the ones you no longer need.</p>
      <p class="sethint">The chat shows the last 300 messages. Older ones are
        kept apart in this browser, and this saves every one of them as a
        text file.</p>
    </div>`;
}

function rollingGroup() {
  const s = settings();
  return `
    <div class="setgroup">
      <h4>Rolling</h4>
      <label class="setcheck">
        <input type="checkbox" data-set="autoRollTables" ${s.autoRollTables ? 'checked' : ''}>
        <span>Roll damage tables automatically</span>
      </label>
      <label class="setcheck">
        <input type="checkbox" data-set="askBeforeRoll" ${s.askBeforeRoll ? 'checked' : ''}>
        <span>Ask before rolling</span>
      </label>
      <label class="setcheck">
        <input type="checkbox" data-set="groupEnemyTurns" ${s.groupEnemyTurns ? 'checked' : ''}>
        <span>The opposition takes one turn</span>
      </label>
      <p class="sethint">Every monster acts together at the highest of their
        rolls, the way the companion app runs it, instead of eight separate
        turns to click through. Off, each one takes its own.</p>
      <p class="sethint">A tray opens first: the modifier plus anything temporary,
        Advantage or Disadvantage whatever the sheet says, and the damage, which
        you can edit for a buff. Enter rolls. Off, a click rolls straight away.</p>
      <div class="setrow${s.autoRollTables ? '' : ' off'}">
        <label>From</label>
        <input type="number" data-set="autoRollAt" min="2" max="6" value="${s.autoRollAt}"
          ${s.autoRollTables ? '' : 'disabled'}>
        <span class="setunit">successes up</span>
      </div>
      <p class="sethint">A hit rolls one table per success beyond the first. Left off,
        the card offers a button instead. Set for this table, so it holds for the room.</p>
    </div>`;
}

/* ---- the room, and what it costs ----

   "How many people can be in a room" has no answer from the architecture: it
   depends on how much the narrator moves things, how much the party talks, and
   how many screens are reading it. So the panel measures a real table instead
   of guessing, and says what the measurement means.

   Reads are the number that scales with people. Every listener gets its own
   copy of every document, so one more screen is one more read per change -
   writes are the narrator's alone and do not move. That asymmetry is the whole
   answer, and the per-screen figure below is what you multiply. */

const n = v => (v || 0).toLocaleString();

function meterRow(label, got, key, screens, elapsedMs) {
  const limit = limitFor(key);
  const pct = Math.round(usedFraction(got, key) * 100);
  const rate = perHour(got, elapsedMs);
  const hours = hoursLeft(got, elapsedMs, key);
  const each = key === 'reads' ? perScreen(got, screens) : null;
  return `
    <div class="qrow">
      <span class="qlbl">${label}</span>
      <span class="qnum">${n(got)}<small>/ ${n(limit)}</small></span>
      <span class="qbar"><i style="width:${Math.min(100, pct)}%"></i></span>
    </div>
    <p class="qhint">${rate === null
    ? 'Measuring. A rate from under a minute of play says nothing useful.'
    : `${n(rate)} an hour at this rate`
      + (hours === null ? '' : ` · about ${hours >= 100 ? '100+' : hours.toFixed(1)} hours of today left`)
      + (each === null ? '' : ` · ${n(each)} per screen`)}</p>`;
}

function roomGroup() {
  const m = meter();
  const screens = Math.max(1, inTheRoom().length + 1);   // the party, and you
  const link = inviteUrl(session.room, location.href);

  return `
    <div class="setgroup">
      <h4>Room</h4>
      <div class="setrow">
        <input class="qlink" value="${esc(link)}" readonly
          title="The link that joins this room as a player" data-q="link">
        <button class="tbbtn" data-q="copy">Copy</button>
      </div>
      <p class="sethint">Anyone with this link joins as a player. It never gives
        out the build tools, whichever side you copy it from.</p>

      <h4>What this table is costing</h4>
      <p class="sethint">Measured since this tab opened, against the free tier's
        day. ${screens === 1 ? 'Nobody else is in the room yet.' : `${screens} screens, counting yours.`}
        Resets about ${esc(resetsAt())}.</p>
      ${meterRow('Reads', m.reads, 'reads', screens, m.elapsedMs)}
      ${meterRow('Writes', m.writes, 'writes', screens, m.elapsedMs)}
      <p class="sethint">Reads are the ones that grow with people: every screen
        gets its own copy of every change. Writes are yours alone and do not
        move when somebody joins.</p>
      <div class="setrow">
        <button class="tbbtn" data-q="reset" title="Count from now, for a measured run">Start again</button>
      </div>
    </div>`;
}

function render() {
  const pop = $('settingsPop');
  pop.innerHTML = appearanceGroup()
    + (session.room && !isPlayerMode() ? roomGroup() : '')
    + (isPlayerMode() ? '' : rollingGroup() + fileGroup());

  pop.querySelector('[data-q="copy"]')?.addEventListener('click', async () => {
    const url = pop.querySelector('[data-q="link"]').value;
    try { await navigator.clipboard.writeText(url); toast('Invite link copied'); }
    catch { pop.querySelector('[data-q="link"]').select(); }
  });
  pop.querySelector('[data-q="reset"]')?.addEventListener('click', () => {
    resetMeter();
    render();
  });

  pop.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    applyTheme(b.dataset.theme);
    try { localStorage.setItem('gaslight.theme', b.dataset.theme); } catch { /* private mode */ }
    requestDraw();
    render();
  }));

  pop.querySelector('[data-chatlog]')?.addEventListener('click', () => { setOpen(false); downloadFullLog(); });
  pop.querySelector('[data-gallery]')?.addEventListener('click', () => { setOpen(false); openGallery(); });

  pop.querySelectorAll('[data-file]').forEach(b => b.addEventListener('click', () => {
    setOpen(false);
    if (b.dataset.file === 'save') saveTable(); else loadTable();
  }));

  /* On change, not on input: the field is a line of emoji being typed and
     repainting the log on every keystroke would fight the caret. */
  pop.querySelector('[data-emoji]')?.addEventListener('change', e => {
    const took = setReactionEmoji(e.target.value);
    e.target.value = took.join(' ');
    paintLog();
  });

  /* Per screen, like the theme: a narrator who finds the drops distracting
     should not be switching them off for the whole table. */
  pop.querySelector('[data-moodon]')?.addEventListener('change', e => {
    setMoodOff(!e.target.checked);
    refreshMood();
  });
  pop.querySelector('[data-fadesheet]')?.addEventListener('change', e => {
    setFadeSheet(e.target.checked);
  });
  pop.querySelector('[data-condfx]')?.addEventListener('change', e => {
    setCondFxEnabled(e.target.checked);
    requestDraw();
  });

  pop.querySelectorAll('[data-fs]').forEach(b => b.addEventListener('click', () => {
    applyTextSize(b.dataset.fs);
    render();
  }));

  pop.querySelectorAll('[data-set]').forEach(el => el.addEventListener('change', () => {
    const key = el.dataset.set;
    settings()[key] = el.type === 'checkbox' ? el.checked : Math.max(2, Math.min(6, +el.value || 2));
    render();
    /* Grouping the opposition changes the length of the played order, so the
       order has to be rebuilt and the turn index clamped against the new one.
       Without this the panel says one thing and the order plays another until
       something else happens to repaint it. */
    if (key === 'groupEnemyTurns') { renderInit(); requestDraw(); }
  }));
}

function setOpen(next) {
  open = next;
  $('settingsPop').hidden = !open;
  $('settingsBtn').setAttribute('aria-expanded', String(open));
  if (open) render();
}

export function initSettings() {
  settings();
  // The system's reduced-motion setting can change under a running table.
  onReducedMotionChange(() => { requestDraw(); if (open) render(); });
  /* The meter ticks at most once a second. Repainting the panel only while it
     is open keeps a counter nobody is looking at from costing anything. */
  onMeter(() => { if (open) render(); });
  $('settingsBtn').addEventListener('click', e => { e.stopPropagation(); setOpen(!open); });
  $('settingsPop').addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', () => { if (open) setOpen(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && open) setOpen(false); });
}
