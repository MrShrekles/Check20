/* How this table was opened: offline, as a room's narrator, or as a player.

   table.html                          offline, full tools (the default)
   table.html?room=ABC123&mode=narrator  a room's narrator, full tools
   table.html?room=ABC123&mode=player    a player: the map in player view,
                                         their own character, no build tools

   Firebase is only loaded when there is a room, so the offline table never
   touches the network.

   Not yet built: the map itself does not sync. Until it does, a player sees
   whatever is on this browser's own player table, not the narrator's map. */

import { $, esc, toast } from './dom.js';
import { state, id as newItemId, layerForKind } from './state.js';
import { requestDraw } from './view.js';
import { playerSpot, NO_SPOT } from './placement.js';
import { fromActiveSheet, loadInto } from './character.js';
import { stepsOf, classFeaturesOf } from './features.js';
import { newDraft } from './creator.js';
import { renameTokensEverywhere } from './order.js';
import { activeSheetState, normaliseCode, isValidCode, inviteUrl } from './rooms.js';

/* Read at import time, so it has to survive being imported without a browser:
   the rules tests reach this module through chat.js, and a bare `location`
   would throw before a single assertion ran. Everything else here is inside a
   function and only ever called from the page. */
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const rawRoom = normaliseCode(params.get('room'));

export const session = {
  room: isValidCode(rawRoom) ? rawRoom : null,
  mode: params.get('mode') === 'player' ? 'player' : 'narrator',
  roomName: '',
  /* `?guest=1` joins with an anonymous Firebase account instead of a real one.

     For testing: a second browser can be in the room in one step rather than
     signing into Google every time. It works because `firestore.rules` gates
     on `request.auth != null`, which an anonymous account satisfies — nothing
     had to be loosened for this.

     It is a URL flag and not a button on purpose. Rooms were deliberately
     gated on real accounts (see the README), and whether a stranger may walk
     into a table as a guest is a decision about the product, not about
     testing. A guest is labelled as one in the badge so a real session is
     never mistaken for this. */
  guest: params.get('guest') === '1',
};

export const isPlayerMode = () => !!session.room && session.mode === 'player';

/* The tools a player keeps. Everything else edits the narrator's map. */
/* A player measures too. Asking the narrator "how far is that" is the most
   common question at a table and the least interesting one to answer out loud,
   and the ruler tells them nothing the map does not already show them. */
export const PLAYER_TOOLS = new Set(['select', 'pan', 'ruler']);
export const toolAllowed = t => !isPlayerMode() || PLAYER_TOOLS.has(t);

/** A player's character always carries this id, so it is found and replaced
    on each visit rather than duplicated. */
export const PLAYER_CHAR_ID = 'player';

/** The storage key autosave should use: a player's table is kept apart from
    the narrator's, which matters most when both are tested in one browser.
    The narrator's is per room (S6b follow-up): one key for every room meant a
    new room opened with the last room's scenes, tokens and chat, and
    published them into it. The table with no room keeps the old key. */
export const LEGACY_AUTOSAVE = 'gaslight.autosave';
export const autosaveKey = () => (isPlayerMode() ? 'gaslight.player'
  : session.room ? `${LEGACY_AUTOSAVE}.${session.room}` : LEGACY_AUTOSAVE);

/* The room code can be hidden for a stream or a shared screen. The choice is
   kept on this device only; copying and Invite still use the real code. */
const HIDE_KEY = 'arc-room-code-hidden';
const readHidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } };
const keepHidden = h => { try { localStorage.setItem(HIDE_KEY, h ? '1' : '0'); } catch { /* not kept */ } };
const EYE_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const EYE_SHUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/></svg>';

/* The fill slider's percent, beside its label. */
function wireFillPercent() {
  const s = $('fillStrength'), p = $('fillPct');
  if (!s || !p) return;
  const paint = () => { p.textContent = `${s.value}%`; };
  s.addEventListener('input', paint);
  paint();
}

/* The settings menu is as tall as the window below the top bar, and scrolls. */
function wireSettingsFit() {
  const btn = $('settingsBtn'), pop = $('settingsPop');
  if (!btn || !pop) return;
  const fit = () => {
    if (pop.hidden) return;
    pop.style.maxHeight = `${Math.max(160, window.innerHeight - pop.getBoundingClientRect().top - 12)}px`;
  };
  btn.addEventListener('click', () => requestAnimationFrame(fit));
  window.addEventListener('resize', fit);
}

/** Called before the first render. Sets up anything that changes the layout. */
export function applySessionChrome() {
  wireFillPercent();
  wireSettingsFit();
  /* A link with a room in it that is not a room code. Better a plain message
     than the narrator's offline table, which is what this used to open. */
  if (params.has('room') && !session.room && params.get('mode') === 'player') {
    showJoinProblem('That room code does not look right. Check the link with whoever sent it.');
    return;
  }
  if (isPlayerMode()) offerCompanion();
  document.body.classList.toggle('mode-player', isPlayerMode());
  document.body.classList.toggle('in-room', !!session.room);
  if (!session.room) return;

  const badge = $('roomBadge');
  badge.hidden = false;
  badge.innerHTML = `
    <span class="rbmode">${isPlayerMode() ? 'Player' : 'Narrator'}</span>
    <button class="rbcode" type="button" title="Copy the room code">${esc(session.room)}</button>
    <button class="rbeye" type="button"></button>
    ${isPlayerMode() ? '' : `<button class="rbinvite" type="button"
      title="Copy a link that joins this room. Paste it anywhere.">Invite</button>`}
    <span class="rbname" id="rbName"></span>
    <a class="rbleave" href="index.html" title="Back to the lobby">Leave</a>`;
  /* Leave: a player's read-only sheet copy (rooms/{CODE}/sheets/{uid}) goes
     with them, as the Companion's Leave does, so the Narrator is not left
     reading a sheet for somebody who has gone. Then back to the lobby. */
  badge.querySelector('.rbleave').addEventListener('click', async e => {
    const a = window.__arc;
    if (!isPlayerMode() || !a?.db || !a.uid) return;
    e.preventDefault();
    const to = e.currentTarget.href || 'index.html';
    const gone = a.deleteDoc(a.doc(a.db, 'rooms', session.room, 'sheets', a.uid)).catch(() => { });
    // Never held at the door by a slow connection.
    await Promise.race([gone, new Promise(r => setTimeout(r, 1500))]);
    location.href = to;
  });
  const codeBtn = badge.querySelector('.rbcode'), eyeBtn = badge.querySelector('.rbeye');
  const paintCode = () => {
    const h = readHidden();
    codeBtn.textContent = h ? '\u2022'.repeat(session.room.length) : session.room;
    codeBtn.setAttribute('aria-label', h ? 'Room code hidden. Copy the room code' : `Room ${session.room}. Copy the room code`);
    eyeBtn.innerHTML = h ? EYE_SHUT : EYE_OPEN;
    eyeBtn.setAttribute('aria-pressed', String(h));
    eyeBtn.title = h ? 'Show the room code' : 'Hide the room code (for streaming or a shared screen)';
    eyeBtn.setAttribute('aria-label', eyeBtn.title);
  };
  eyeBtn.addEventListener('click', e => { keepHidden(!readHidden()); paintCode(); e.currentTarget.blur(); });
  paintCode();
  codeBtn.onclick = async e => {
    try { await navigator.clipboard.writeText(session.room); toast('Room code copied'); }
    catch { toast(readHidden() ? 'Could not copy the room code' : `Room ${session.room}`); }
    e.target.blur();
  };

  /* The link, not the code. Reading out six characters over voice chat and
     having somebody type them into a lobby was the whole join flow, and every
     step of it was a chance to mishear a letter. The clipboard can fail - it
     needs a secure context and permission - so the link is also put on screen
     to be copied by hand rather than being lost with a shrug. */
  badge.querySelector('.rbinvite')?.addEventListener('click', async e => {
    const url = inviteUrl(session.room, location.href);
    try {
      await navigator.clipboard.writeText(url);
      toast('Invite link copied. Paste it in Discord');
    } catch {
      window.prompt('Copy this link:', url);
    }
    e.target.blur();
  });
}

/** Called after the table state is restored. Player mode takes over here. */
export function applySessionState({ setActiveCharacter, renderRoster, renderSpeakers }) {
  if (!isPlayerMode()) return;

  // Players see what players see: narrator layers hidden, full darkness.
  state.playerView = true;
  $('pvToggle')?.classList.add('on');

  /* Their own character, from the phone's save on this device. Signed in,
     the cloud copy replaces this a moment later (charsync.js); this is what
     works offline and signed out, and what shows in the meantime. */
  const loaded = fromActiveSheet(activeSheetState(),
    { id: PLAYER_CHAR_ID, stepsOf, classFeatures: classFeaturesOf });
  if (loaded) {
    const i = state.chars.findIndex(c => c.id === PLAYER_CHAR_ID);
    /* Merged, not replaced: the save is the truth for what it carries, and
       what only this table set (colour, durations, overrides) is kept. */
    const imported = i >= 0 ? loadInto(state.chars[i], loaded) : loaded;
    if (i >= 0) state.chars[i] = imported;
    else state.chars.unshift(imported);
    // Every page, not only the open one: a token left on another scene used
    // to keep its old name until that scene was opened.
    renameTokensEverywhere(state, PLAYER_CHAR_ID, imported.name);
    renderRoster();
    renderSpeakers();
    setActiveCharacter(imported);
    $('speaker').value = imported.name;
  } else {
    /* No character on this device. That used to be a toast telling them to go
       and use a different app, which is a dead end at the exact moment
       somebody has followed a link to join a game. Gaslight has had the whole
       six-step creator all along; it was simply never offered to a player. */
    startPlayerCharacter();
  }
  requestDraw();
}

/**
 * Begin a character for the person sitting here.
 *
 * It takes `PLAYER_CHAR_ID` from the start, because that id is what binds a
 * character to its token, keeps the narrator's board from overwriting it, and
 * tells `publishMyToken()` which one is theirs.
 */
export function startPlayerCharacter() {
  if (state.chars.some(c => c.id === PLAYER_CHAR_ID)) return null;
  const ch = newDraft(0);
  ch.id = PLAYER_CHAR_ID;
  try { ch.name ||= localStorage.getItem('arc-join-name') || ''; } catch { /* private mode */ }
  state.chars.unshift(ch);
  onNewCharacter?.(ch);
  toast('Make your character: six steps, and the table sees you when you finish.');
  return ch;
}

/* Set by main.js: the rail and the roster have to open on the new character,
   and session.js cannot reach either without importing half the app. */
let onNewCharacter = null;
export const setNewCharacterHook = fn => { onNewCharacter = fn; };

/**
 * Make sure this player has a token, and tell the room where it is.
 *
 * A player has Select, Pan and Ruler — no Token tool — so they cannot place
 * one themselves, and waiting for the narrator to notice and do it by hand is
 * not a welcome. One is put in the middle of what they are looking at, and the
 * narrator's map grows it from the move that follows.
 */
export function ensurePlayerToken() {
  if (!isPlayerMode()) return null;
  const ch = state.chars.find(c => c.id === PLAYER_CHAR_ID);
  if (!ch || ch.draft) return null;                  // not finished yet

  let it = state.items.find(i => i.charId === PLAYER_CHAR_ID);
  if (!it) {
    /* Where any player's drop goes (B3): the arrival area, or somewhere they
       can already see. Nowhere yet means no token until there is. */
    const p = playerSpot();
    if (!p) { toast(NO_SPOT); return null; }
    const layer = layerForKind('token');
    it = {
      id: newItemId(), kind: 'token',
      layerId: layer?.id || state.activeLayerId,
      x: p.x,
      y: p.y,
      name: ch.name || 'Player',
      color: ch.color || '#4c6e6e',
      size: 1,
      charId: PLAYER_CHAR_ID,
    };
    state.items.push(it);
    requestDraw();
  } else if (ch.name && it.name !== ch.name) {
    it.name = ch.name;
  }
  return it;
}

function showOffline(why) {
  const el = document.getElementById('rbName');
  if (!el) return;
  el.textContent = 'offline';
  el.title = why;
  el.classList.add('off');
}

/* ---- the cards a link opens onto ---- */

const NAME_KEY = 'arc-join-name';
const PHONE_KEY = 'gaslight.phonechoice';
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const ssGet = k => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };
const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } };

function joinCard(html) {
  document.getElementById('joinCard')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'joinCard';
  wrap.className = 'joincard-back';
  wrap.innerHTML = `<div class="joincard" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  return wrap;
}

/** A bad or closed room: a plain message and a way out, never a blank table. */
function showJoinProblem(message) {
  const w = joinCard(`<h2>Cannot join this table</h2><p>${esc(message)}</p>
    <a class="jcbtn" href="index.html">Go to the lobby</a>`);
  w.querySelector('a').focus();
}

/* A phone-sized screen that opens an invite is offered the Companion first,
   once per session. Width and pointer, not the user agent. */
function offerCompanion() {
  let phone = false;
  try { phone = matchMedia('(max-width: 700px) and (pointer: coarse)').matches; } catch { /* old browser */ }
  if (!phone || ssGet(PHONE_KEY)) return;
  const w = joinCard(`<h2>Playing on a phone?</h2>
    <p>The Companion is built for it: your sheet, your rolls and the party chat.</p>
    <a class="jcbtn jcprimary" id="jcCompanion" href="../companion/home.html?room=${encodeURIComponent(session.room)}">Open the Companion</a>
    <button class="jcbtn" id="jcTable" type="button">Continue to the table</button>`);
  w.querySelector('#jcCompanion').onclick = () => ssSet(PHONE_KEY, 'companion');
  w.querySelector('#jcTable').onclick = () => { ssSet(PHONE_KEY, 'table'); w.remove(); };
}

/* Signed out, in a room: one small card. Not the lobby. A name, Google, or
   guest, and the table reconnects on its own the moment either succeeds,
   because a reload would lose whatever is already on the map. */
function offerSignIn() {
  const el = document.getElementById('rbName');
  if (el) { el.textContent = ''; el.classList.remove('off'); }
  if (document.getElementById('joinCard')?.dataset.kind === 'signin') return;

  const w = joinCard(`<h2>Join the table</h2>
    <label class="jclabel" for="jcName">Your name</label>
    <input id="jcName" type="text" maxlength="40" autocomplete="nickname" placeholder="What should the table call you?">
    <button class="jcbtn jcprimary" id="jcGoogle" type="button">Sign in with Google</button>
    <button class="jcbtn" id="jcGuest" type="button">Join as guest</button>
    <p class="jcnote" id="jcNote" hidden></p>`);
  w.dataset.kind = 'signin';
  const name = w.querySelector('#jcName');
  name.value = lsGet(NAME_KEY);
  const note = msg => { const n = w.querySelector('#jcNote'); n.textContent = msg; n.hidden = !msg; };
  const remember = () => {
    const v = name.value.trim();
    if (!v) return;
    try { localStorage.setItem(NAME_KEY, v); } catch { /* private mode */ }
    const d = state.chars.find(c => c.id === PLAYER_CHAR_ID && c.draft && !c.name);
    if (d) d.name = v;
  };
  const buttons = [...w.querySelectorAll('button')];
  const busy = on => buttons.forEach(b => { b.disabled = on; });

  w.querySelector('#jcGoogle').onclick = async () => {
    const a = window.__arc;
    if (!a?.auth) return;
    remember(); busy(true); note('');
    try {
      await a.signInWithPopup(a.auth, new a.GoogleAuthProvider());
      // firebase.js fires arc:auth-changed, which brings us back through here.
    } catch (err) {
      console.warn('[gaslight] sign-in:', err);
      busy(false);
      note(err?.code === 'auth/popup-blocked'
        ? 'The sign-in window was blocked. Allow pop-ups for this page.'
        : 'Sign-in did not finish.');
    }
  };
  w.querySelector('#jcGuest').onclick = async () => {
    const a = window.__arc;
    if (!a?.auth) return;
    remember(); busy(true); note('');
    session.guest = true;
    try {
      await a.signInAnonymously(a.auth);
    } catch (err) {
      console.warn('[gaslight] guest sign-in:', err);
      session.guest = false;
      busy(false);
      note('Guest sign-in is not available. Try Google instead.');
    }
  };

  /* Once, and only while we are actually waiting for it. */
  const onAuth = () => {
    if (!window.__arc?.uid) return;
    document.removeEventListener('arc:auth-changed', onAuth);
    w.remove();
    connectRoom();
  };
  document.addEventListener('arc:auth-changed', onAuth);
}

/** Fetch the room's name for the badge. Best effort; the badge works without it. */
export async function connectRoom() {
  if (!session.room) return;
  try {
    // Listener first: firebase.js can fire its ready event the moment it loads.
    const ready = new Promise(resolve => {
      const t = setTimeout(() => resolve(false), 8000);
      document.addEventListener('arc:firebase-ready', () => { clearTimeout(t); resolve(true); }, { once: true });
    });
    await import('../../scripts/firebase.js');
    /* Two different problems wearing the same word.

       Firebase not loading is offline and there is nothing to do about it.
       Being signed out is not offline at all — it is one click from working,
       and the old code said "offline" to both and offered neither an
       explanation nor a way forward. A player following a room link hit that
       wall and had no reason to think signing in would help. */
    const up = await ready;
    if (!up) {
      showOffline('Cannot reach the room. The table still works on its own.');
      return;
    }

    /* Count what the room costs, from here: the shim exists and nothing has
       started listening yet, which are the two things the meter needs to be
       true. Wrapped once rather than counted at each call site, because a
       meter that misses a call is false confidence about the one number you
       went looking for. */
    const { installMeter } = await import('./quota.js');
    installMeter(window.__arc);
    if (!window.__arc?.uid && session.guest) {
      const a = window.__arc;
      try {
        await a.signInAnonymously(a.auth);
      } catch (err) {
        console.warn('[gaslight] guest sign-in:', err);
        showOffline('Guest sign-in failed. Anonymous accounts may be off for this project.');
        return;
      }
    }
    if (!window.__arc?.uid) {
      offerSignIn();
      return;
    }
    const { getRoom } = await import('./rooms.js');
    const room = await getRoom(session.room);
    if (!room) {
      document.getElementById('rbName').textContent = 'room not found';
      document.getElementById('rbName').classList.add('off');
      if (isPlayerMode()) showJoinProblem(`There is no room ${session.room}. Check the link with whoever sent it.`);
      return;
    }
    if (room.status === 'closed' && isPlayerMode()) {
      showJoinProblem('This campaign has been closed by its Narrator.');
      return;
    }
    session.roomName = room.name || '';

    /* The room's name IS the table's name.

       There were two of them, side by side in the same bar, saying different
       things about the same table: a header reading "Untitled Table" because
       nobody had ever edited it, and a badge reading the room's real name. The
       header one was the leftover - offline it is the only name there is and
       it names the save file, but in a room the name everybody sees is the
       room's, and a second one beside it is just noise with a different answer.
    */
    if (room.name) {
      const { syncTableName } = await import('./persistence.js');
      syncTableName();
      document.title = `${room.name} · Gaslight Table`;
    }

    /* The badge no longer repeats it. What is left there is the thing the
       header cannot say: that this is a guest account rather than a real one.
    */
    $('rbName').textContent = session.guest ? 'guest' : '';

    /* Everything above this line is a badge. This is the part that makes it a
       table: the narrator starts publishing the board, and a player starts
       following it. Here, because this is the moment both the room and the
       signed-in account are known to exist. */
    const { startSync } = await import('./sync.js');
    startSync();

    /* The chat is the companion app's collection, not this app's. Gaslight has
       been writing a line into it on join since the lobby existed and never
       reading it back, so a player on their phone and a narrator at the table
       were talking into two different logs. */
    const { startChatSync } = await import('./chatsync.js');
    startChatSync();

    /* A player's character is their cloud character (D5): load it, follow
       it, and send back what changes at the table (G2.2). */
    const { startCharSync } = await import('./charsync.js');
    startCharSync();
  } catch (err) {
    console.warn('[gaslight] could not reach the room:', err);
    document.getElementById('rbName').textContent = 'offline';
    document.getElementById('rbName').classList.add('off');
  }
}
