/* Session notes, handouts and lore.

   An entry is the narrator's: title, body, who it is shared with, and a Show
   button that pops it up for them. Underneath it, anyone at the table can leave a note —
   what the party made of the thing, who they suspect, what they wrote down.
   Notes are attributed to whoever the chat's speaker box is set to, so a
   player's notes come from their character.

   In player mode the entry itself is read-only; the notes are not.

   Every entry is the narrator's unless they share it with the party or with
   one player (batch 6; the rule is scripts/check20/journalvis.js). A player
   lists the party's and their own; the narrator's own Player view lists the
   party's only, since it is nobody in particular.

   Batch 6 took "Hand out" (send to chat) off entries. Show replaces it: the
   entry pops up for whoever it is shared with, and the chat gets one line
   saying so, not the whole text. */

import { state, id } from './state.js';
import {
  UNFILED, SEP, cleanPath, folderOf, depthOf, leafOf, parentOf,
  isUnder, renamedPath, folderNamesFor, filedIn, filedUnder, MAX_DEPTH,
} from './folders.js';
import { $, esc, toast } from './dom.js';
import { postNote, now } from './chat.js';
import { switchTab } from './tabs.js';
import { isPlayerMode } from './session.js';
import { chatSyncing, shareHandout, withdrawHandout } from './chatsync.js';
import {
  entriesFor, isShared, sharedWithParty, toggleShown, setShare, audienceLabel,
  showLine, migrateJournal, visibilityOf, playerOf, forPlayer, JOURNAL_NARRATOR, JOURNAL_PARTY,
  mergeThread, makeLine, mayPost, mayRemoveLine, THREAD_MAX_TEXT, journalMatches, pipInitials,
} from './journalshare.js';
import {
  setJournalHook, journalSyncing, roomEntries, roomNotesFor, addRoomNote,
  removeRoomNote, foldRoomNotes, forgetEntry, publishJournal, showEntry,
  roomThreadFor, inRoom, addThreadLine, removeThreadLine, foldRoomThread,
} from './journalsync.js';
import { inTheRoom } from './sync.js';
import { whisperEntry } from '../../scripts/check20/safety.js';

/* Player view is a preview of a player's screen, so it hides what a player
   session hides and edits nothing a player could not. */
const asPlayer = () => isPlayerMode() || !!state.playerView;

/* Who is looking, for the visibility rule. Player view is nobody in
   particular, so it sees the party's entries and no one player's. */
const viewer = () => (asPlayer()
  ? { narrator: false, uid: isPlayerMode() ? (window.__arc?.uid || '') : '' }
  : { narrator: true, uid: '' });

const noteSvg = '<svg width="12" height="12" viewBox="0 0 24 24" style="stroke:var(--gold-dark);fill:none;stroke-width:1.6"><path d="M5 4h11l3 3v13H5z"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>';
const delSvg = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/></svg>';
const xSvg = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const eyeSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
const shutSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><path d="M4 20L20 4"/></svg>';

/* Who can read this entry, as a button that says so in words. Always shown,
   not faded in on hover like the delete: a narrator should be able to see at a
   glance which entries the table can read without pointing at each one. */
function visButton(j) {
  const on = isShared(j);
  const who = sharedWithParty(j) ? 'The party' : audienceLabel(j);
  return `<button class="jvis${on ? ' party' : ''}" data-a="vis" aria-pressed="${on}"
    title="${on ? `${esc(who)} can read this. Click to hide it.` : 'Only you can read this. Click to show it again, to whoever it was shared with last.'}">
    ${on ? eyeSvg : shutSvg}<span>${esc(audienceLabel(j))}</span></button>`;
}

/* The Share buttons: Share all (the party), a pip per player, Share none (the
   Narrator's alone). One at a time: the lit one is who can read it. The
   players are whoever the room has heard from, plus the one it is shared with
   now if they are not here, so the choice does not vanish when somebody steps
   away. */
function shareButtons(j) {
  const vis = visibilityOf(j);
  const here = inTheRoom().filter(p => forPlayer(p.uid));
  const cur = playerOf(vis);
  if (cur && !here.some(p => p.uid === cur)) here.push({ uid: cur, name: j.shareName || 'One player' });
  const btn = (v, cls, label, title, name = '') => `<button type="button" class="${cls}${v === vis ? ' on' : ''}" data-share="${esc(v)}"
      data-name="${esc(name)}" aria-pressed="${v === vis}" title="${esc(title)}">${esc(label)}</button>`;
  return `<div class="jsharebtns" data-f="share" role="group" aria-label="Who can read this entry">
      ${btn(JOURNAL_PARTY, 'jsb', 'Share all', 'The whole party can read it')}
      ${here.map(p => btn(forPlayer(p.uid), 'jpip', pipInitials(p.name), `Only ${p.name || 'this player'} can read it`, p.name || 'Player')).join('')}
      ${btn(JOURNAL_NARRATOR, 'jsb', 'Share none', 'Only you can read it')}
    </div>`;
}

/** Who a note is from: the chat speaker, so players sign as their character. */
const speaker = () => $('speaker')?.value || (isPlayerMode() ? 'Player' : 'Narrator');

const notesOf = j => (j.notes ||= []);

/* The notes a card shows. A player's copy of a room entry already carries
   everyone's. The narrator's own party entry is their local notes plus what
   players have written on it in the room. Anything else is local only. */
function notesFor(j) {
  if (j.fromRoom) return j.notes || [];
  if (!isPlayerMode() && isShared(j) && journalSyncing()) {
    return [...notesOf(j), ...roomNotesFor(j.id)].sort((a, b) => (a.at || 0) - (b.at || 0));
  }
  return notesOf(j);
}

const myUid = () => window.__arc?.uid || '';

function noteRow(j, n) {
  /* A note from the room is somebody's, and the rules let a player take back
     only their own. The narrator may take anyone's off their own entry. */
  const canDelete = !n.remote || !isPlayerMode() || n.uid === myUid();
  const row = document.createElement('div');
  row.className = 'jnote';
  row.innerHTML = `
    <div class="jnotehead">
      <b>${esc(n.who || 'Someone')}</b>
      <span>${esc(n.time || '')}</span>
      ${canDelete ? `<button class="icobtn" data-a="delnote" title="Remove this note">${xSvg}</button>` : ''}
    </div>
    <p>${esc(n.text)}</p>`;
  row.querySelector('[data-a=delnote]')?.addEventListener('click', () => {
    if (n.remote) {
      removeRoomNote(j.id, n.uid, n.id).then(done => {
        if (!done) toast('That note could not be removed. Are you still connected?');
      });
      return;
    }
    j.notes = notesOf(j).filter(x => x !== n);
    renderJournal();
  });
  return row;
}

/* ---- the thread (batch 7) ----

   A shared entry has a short discussion under its notes: lines from anyone
   who can read it, the Narrator included, in the room's copy. The rule is
   scripts/check20/journalthread.js, which the Companion uses too. */

/* The lines a card shows. A player's room entry carries the room's. The
   narrator's own shared entry shows the room's, plus any it kept when the
   entry was hidden before. Nothing else has a thread. */
function threadFor(j) {
  if (j.fromRoom) return j.thread || [];
  if (!isPlayerMode() && isShared(j) && journalSyncing()) return mergeThread(j.thread, roomThreadFor(j.id));
  return [];
}

/* Who is posting: the real person behind this screen, with their uid. The
   narrator's Player view is nobody, so it posts nothing. */
const poster = () => (isPlayerMode()
  ? { narrator: false, uid: myUid() }
  : { narrator: !state.playerView, uid: state.playerView ? '' : myUid() });

const threadOn = j => (j.fromRoom || (!isPlayerMode() && isShared(j))) && journalSyncing();

function threadRow(j, l) {
  const row = document.createElement('div');
  row.className = 'jline';
  const kept = !l.uid || !inRoom(j.id) || !roomThreadFor(j.id).some(x => x.id === l.id);
  const canDelete = !kept && mayRemoveLine(l, poster());
  row.innerHTML = `<b>${esc(l.who || 'Someone')}</b> <span>${esc(l.text)}</span>
    ${canDelete ? `<button class="icobtn" data-a="delline" title="Remove this line">${xSvg}</button>` : ''}`;
  row.querySelector('[data-a=delline]')?.addEventListener('click', () => {
    removeThreadLine(j.id, l.uid, l.id).then(done => {
      if (!done) toast('That line could not be removed. Are you still connected?');
    });
  });
  return row;
}

function threadBlock(j, c) {
  const box = c.querySelector('.jthread');
  if (!box) return;
  const lines = threadFor(j);
  const list = box.querySelector('.jlines');
  lines.forEach(l => list.appendChild(threadRow(j, l)));
  const field = box.querySelector('[data-f=line]');
  if (!field) return;
  const post = () => {
    const text = field.value;
    const line = makeLine(text, { id: id(), who: speaker(), at: Date.now() });
    if (!line) return;
    if (!inRoom(j.id)) return toast('The room does not have this entry yet. Try again in a moment.');
    field.value = '';
    j.open = true;
    addThreadLine(j.id, line).then(done => {
      if (!done) { field.value = text; toast('That line did not reach the room. Are you still connected?'); }
    });
  };
  box.querySelector('[data-a=postline]').addEventListener('click', post);
  field.addEventListener('keydown', e => { if (e.key === 'Enter') post(); });
}

/* Folders are a field on the entry, not a container holding it. Entries keep
   their order; the list is grouped for display only. An entry with no folder
   sits under "Unfiled", which is always last. Collapsed folders are remembered
   for the session but not saved: which drawers you had open is not table state. */
const collapsed = new Set();

/* What is being looked for. Not saved: a search is where you are, not what the
   table is. Folders answer "where did I put it"; search answers "what did I
   call it", and with thirty entries the second question is the common one. */
let query = '';

/** Does this entry match what is being looked for? Title, body, folder,
    notes, and the thread lines shown under it (batch 7), only when shown. */
function matches(j) {
  if (!query) return true;
  return journalMatches(j, query, { notes: notesFor(j), thread: threadOn(j) ? threadFor(j) : [] });
}

/* A name no folder is using, for a pair that has just been grouped. */
function freshFolderName() {
  const taken = new Set(state.journal.map(folderOf));
  if (!taken.has('New folder')) return 'New folder';
  for (let n = 2; ; n++) if (!taken.has(`New folder ${n}`)) return `New folder ${n}`;
}

/** Open one entry in the Journal tab: its folders unfolded and any search
    cleared. The Narrator sheet's NPCs open through this (S19). */
export function openEntry(entryId) {
  const j = state.journal.find(x => x.id === entryId);
  if (!j) return false;
  query = '';
  const box = $('journalSearch');
  if (box) box.value = '';
  for (const c of [...collapsed]) if (c === folderOf(j) || isUnder(folderOf(j), c)) collapsed.delete(c);
  j.open = true;
  switchTab('journal');
  renderJournal();
  $('journalList')?.querySelector(`[data-entry="${entryId}"]`)?.scrollIntoView({ block: 'nearest' });
  return true;
}

/** Every folder in the journal, in the order they first appear. */
export const folderNames = () => folderNamesFor(state.journal);

/** Shut a folder and everything inside it goes with it. */
const hiddenBy = name => [...collapsed].some(c => isUnder(name, c));

/**
 * An entry was dropped on something.
 *
 * On a folder it joins it at that folder's full path, so dragging into a
 * nested folder needs no special case. On another loose entry the two become
 * a new folder; on an entry already in one it joins that one rather than
 * nesting, which is the rule the scene strip uses too.
 */
function dropOn(dragId, target) {
  const j = state.journal.find(x => x.id === dragId);
  if (!j) return;

  if (target.folder !== undefined) {
    const path = cleanPath(target.folder);
    if (!path || target.folder === UNFILED) delete j.folder;
    else j.folder = path;
  } else if (target.entryId && target.entryId !== dragId) {
    const onto = state.journal.find(x => x.id === target.entryId);
    if (!onto) return;
    const name = cleanPath(onto.folder) || freshFolderName();
    onto.folder = name;
    j.folder = name;
    collapsed.delete(name);
    /* Filed together means sitting together: leaving the dragged entry where
       it started would put one folder's contents in two places in the list. */
    state.journal.splice(state.journal.indexOf(j), 1);
    state.journal.splice(state.journal.indexOf(onto) + 1, 0, j);
  }
  renderJournal();
}

/**
 * Rename a level, and everything beneath it.
 *
 * The new text is a LEAF, not a path: typing "The Inn" on a folder inside
 * "Act One" means "Act One/The Inn", not a new top-level folder. A slash
 * typed in here is cleaned away rather than making a level nobody asked for.
 */
function renameFolder(from, to) {
  const leaf = cleanPath(to);
  if (from === UNFILED) return renderJournal();

  if (!leaf) {
    /* Cleared, which in a field that names a folder means "take these out of
       it" rather than "make a folder with no name" — the second is what used
       to happen and it hid the whole board. */
    for (const j of state.journal) {
      if (isUnder(folderOf(j), from)) delete j.folder;
    }
    collapsed.delete(from);
    return renderJournal();
  }

  for (const j of state.journal) {
    const next = renamedPath(j.folder, from, leaf);
    if (next !== cleanPath(j.folder)) j.folder = next;
  }
  const moved = renamedPath(from, from, leaf);
  if (collapsed.delete(from)) collapsed.add(moved);
  renderJournal();
}

/**
 * Put a folder inside another one, or back at the top.
 *
 * Dropping a folder on a folder nests it \u2014 the same gesture that files an
 * entry, which is the point: nesting should not need somebody to know that a
 * slash means something. Dropping one on the list takes it back out.
 *
 * Everything UNDER it comes along. Moving "Act One" has to take
 * "Act One/The Inn" with it, or the inn is orphaned in the middle of
 * another act.
 */
function nestFolder(from, into) {
  if (from === UNFILED || !from) return;

  const target = into === UNFILED || into === undefined ? '' : cleanPath(into);
  if (target === from) return;                       // into itself
  if (target && isUnder(target, from)) {
    /* Into its own child, which would cut the branch off the tree it is being
       dragged into. Every file manager refuses this and so does this one. */
    return toast('A folder cannot go inside itself.');
  }
  if (parentOf(from) === target) return;             // already there

  const leaf = leafOf(from);
  const dest = target ? target + SEP + leaf : leaf;
  if (dest.split(SEP).length > MAX_DEPTH) {
    return toast(`Folders go ${MAX_DEPTH} deep. Move it somewhere shallower first.`);
  }

  const moved = [];
  for (const j of state.journal) {
    if (!isUnder(folderOf(j), from)) continue;
    j.folder = cleanPath(dest + folderOf(j).slice(from.length));
    moved.push(j);
  }
  if (!moved.length) return;

  /* The block sits together after the move, and inside the folder it joined \u2014
     so a nested folder appears under its new parent rather than wherever its
     entries happened to be in the list. */
  const rest = state.journal.filter(j => !moved.includes(j));
  const at = target
    ? rest.findLastIndex(j => isUnder(folderOf(j), target))
    : -1;
  const i = at < 0 ? rest.length : at + 1;
  state.journal = [...rest.slice(0, i), ...moved, ...rest.slice(i)];

  // A folder you have just filed somewhere is one you want to see.
  collapsed.delete(dest);
  for (const c of [...collapsed]) if (isUnder(c, from)) collapsed.delete(c);
  renderJournal();
}

let dragId = null;
let dragFolder = null;

/* Which folder's name is open for editing. One at a time, and not saved. */
let renaming = null;

const pencilSvg = '<svg viewBox="0 0 24 24"><path d="M16 3l5 5L8 21H3v-5z"/></svg>';
const doneSvg = '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></svg>';

/* The field only exists after the re-render that opens it, so the focus has to
   wait for the element that is about to replace this one. */
function focusName(oldHead) {
  const name = oldHead.querySelector('.jfname')?.textContent;
  requestAnimationFrame(() => {
    const el = [...document.querySelectorAll('.jfname[contenteditable]')]
      .find(x => x.textContent === name);
    if (!el) return;
    el.focus();
    const r = document.createRange();
    r.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  });
}

/** Rename a folder, and everything filed under it. */
export function renderJournal() {
  const list = $('journalList');
  if (!list) return;
  // Entries saved before batch 6 take today's shape; a no-op after the first.
  migrateJournal(state.journal);
  const keep = grabFocus(list);
  paintJournal(list);
  if (keep) putFocus(list, keep);
}

/* The journal now repaints when somebody else does something — a player adds
   a note, the narrator fixes a word — and a repaint replaces every field. So
   whatever was being typed into keeps its text, its caret and its focus, or a
   note half-written when another lands is a note lost. */
function grabFocus(list) {
  const el = document.activeElement;
  if (!el || !list.contains(el) || !el.dataset?.f) return null;
  const card = el.closest('[data-entry]');
  if (!card) return null;
  return {
    entry: card.dataset.entry, f: el.dataset.f, value: el.value,
    start: el.selectionStart, end: el.selectionEnd,
  };
}

function putFocus(list, k) {
  const card = [...list.querySelectorAll('[data-entry]')].find(c => c.dataset.entry === k.entry);
  const el = card?.querySelector(`[data-f="${k.f}"]`);
  if (!el) return;
  // A note is not in state until it is sent, so its text has to be put back.
  if (k.f === 'note' || k.f === 'line') el.value = k.value;
  el.focus();
  try { el.setSelectionRange(k.start, k.end); } catch { /* not a text field */ }
}

/* What this screen lists. A narrator: their whole journal (Player view: the
   party's part of it). A player in a live room: the narrator's party entries
   from the room, and any party entry in their own table that the room does not
   already have. */
function listed() {
  const own = entriesFor(state.journal, viewer());
  if (!isPlayerMode() || !journalSyncing()) return own;
  const room = roomEntries();
  const ids = new Set(room.map(j => j.id));
  return [...room, ...own.filter(j => !ids.has(j.id))];
}

function paintJournal(list) {
  const readOnly = asPlayer();
  list.innerHTML = '';

  /* A player cannot write an entry, so the button that makes one only made an
     empty card they could not type in. */
  const addRow = $('journalAdd')?.closest('.addrow');
  if (addRow) addRow.hidden = readOnly;

  const visible = listed();
  const hits = visible.filter(matches);

  if (!visible.length) {
    list.innerHTML = readOnly
      ? '<div class="hint" style="text-align:center;padding:20px 0">Nothing in the journal has been shared with you yet.</div>'
      : '<div class="hint" style="text-align:center;padding:20px 0">The journal is empty. Session notes, handouts, and lore go here.</div>';
    return;
  }
  if (!hits.length) {
    list.innerHTML = `<div class="hint" style="text-align:center;padding:20px 0">Nothing matches “${esc(query)}”.</div>`;
    return;
  }

  /* One pass, grouped. A single Unfiled folder and nothing else is just a flat
     list, so the header is not drawn at all. While searching every folder is
     opened: a hit hidden inside a shut drawer is a search that looks broken. */
  const searching = !!query;
  const ordered = folderNamesFor(hits);
  const onlyUnfiled = ordered.length === 1 && ordered[0] === UNFILED;

  for (const name of ordered) {
    // A folder shut higher up takes everything under it with it.
    if (!searching && hiddenBy(parentOf(name))) continue;
    const inFolder = filedIn(hits, name);
    if (!onlyUnfiled) {
      const shut = !searching && collapsed.has(name);
      const head = document.createElement('div');
      head.className = 'jfolder' + (shut ? ' shut' : '');
      head.dataset.folder = name;
      // One indent per level, so the nesting is visible rather than implied.
      head.style.setProperty('--jdepth', depthOf(name));
      head.dataset.depth = depthOf(name);
      const canEdit = !readOnly && name !== UNFILED;
      const editing = renaming === name;
      head.innerHTML = `
        <span class="jfcaret">${shut ? '▸' : '▾'}</span>
        <span class="jfname"${editing ? ' contenteditable="true" spellcheck="false"' : ''}>${esc(leafOf(name))}</span>
        <span class="jfcount">${filedUnder(hits, name).length}</span>
        ${canEdit ? `<button class="jfedit" data-j="rename" title="${editing ? 'Done' : 'Rename this folder'}">${editing ? doneSvg : pencilSvg}</button>` : ''}`;
      head.addEventListener('click', e => {
        if (e.target.closest('[data-j=rename]')) {
          /* Renaming is a mode you enter on purpose. An always-editable name
             fought every other thing the header does — a click to collapse
             put a caret in it instead, and a drag selected the text. */
          if (editing) {
            renameFolder(name, head.querySelector('.jfname').textContent);
            renaming = null;
          } else {
            renaming = name;
          }
          renderJournal();
          if (renaming) focusName(head);
          return;
        }
        if (editing) return;                 // the field is the field
        if (shut) collapsed.delete(name); else collapsed.add(name);
        renderJournal();
      });

      /* Renaming a folder renames it for everything inside it — a folder is a
         string on each entry rather than an object, so there is nothing else
         to keep in step. Unfiled is not a folder and cannot be renamed. */
      const nameEl = head.querySelector('.jfname[contenteditable]');
      if (nameEl) {
        nameEl.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); }
          if (e.key === 'Escape') { nameEl.textContent = name; renaming = null; renderJournal(); }
        });
        nameEl.addEventListener('blur', () => {
          const next = nameEl.textContent;
          renaming = null;
          renameFolder(name, next);
        });
      }

      /* A folder drags by its whole header, which moves every entry under it.
         Not while its name is being edited: that would take the drag back off
         the field the pencil just opened. */
      if (canEdit && !editing) {
        head.draggable = true;
        head.addEventListener('dragstart', e => {
          e.stopPropagation();
          dragFolder = name;
          dragId = null;
          e.dataTransfer.setData('text/plain', 'folder:' + name);
          e.dataTransfer.effectAllowed = 'move';
          head.classList.add('jdragging');
        });
        head.addEventListener('dragend', () => {
          dragFolder = null;
          head.classList.remove('jdragging');
          document.querySelectorAll('.jdrop').forEach(x => x.classList.remove('jdrop'));
        });
      }
      if (!readOnly) dropTarget(head, () => ({ folder: name }));
      list.appendChild(head);
      if (shut) continue;
    }
    if (!inFolder.length) continue;   // a level that only holds other levels
    /* The entries are indented with their folder, not left at the margin.
       Indenting only the header meant a nested folder's contents sat exactly
       where a top-level folder's did, so two levels of nesting read as one
       flat list with slightly wobbly headers — the nesting worked and looked
       like it had not. */
    renderEntries(inFolder, list, readOnly, folderNames(), onlyUnfiled ? 0 : depthOf(name) + 1);
  }

  /* The list itself takes a drop, which is how an entry comes back out of a
     folder. Last, so a folder header or a card wins where they overlap. */
  if (!readOnly) dropTarget(list, () => ({ folder: UNFILED }));
}

/* ---- drag and drop ----

   HTML5 drag, the same as the scene strip and the website's session board:
   what is being asked is "put this with that", not "slide this along a list". */

function dropTarget(el, what) {
  el.addEventListener('dragover', e => {
    if (!dragId && !dragFolder) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    el.classList.add('jdrop');
  });
  el.addEventListener('dragleave', () => el.classList.remove('jdrop'));
  el.addEventListener('drop', e => {
    e.preventDefault();
    e.stopPropagation();
    el.classList.remove('jdrop');
    const target = what();
    /* A folder dropped on a folder reorders; an entry dropped on anything
       files. The two share a drop target because they land on the same thing. */
    if (dragFolder) {
      if (target.folder !== undefined) nestFolder(dragFolder, target.folder);
      return;
    }
    const id = dragId || e.dataTransfer.getData('text/plain');
    if (id && !String(id).startsWith('folder:')) dropOn(id, target);
  });
}

function dragSource(el, j) {
  el.draggable = true;
  el.addEventListener('dragstart', e => {
    /* A card carries a title you can rename and a body you can type in.
       Starting a drag from inside either would stop you selecting text. */
    if (e.target.closest('input, textarea, [contenteditable]')) { e.preventDefault(); return; }
    dragId = j.id;
    e.dataTransfer.setData('text/plain', j.id);
    e.dataTransfer.effectAllowed = 'move';
    el.classList.add('jdragging');
  });
  el.addEventListener('dragend', () => {
    dragId = null;
    el.classList.remove('jdragging');
    document.querySelectorAll('.jdrop').forEach(x => x.classList.remove('jdrop'));
  });
}

/** The search box. Called once; it lives above the list and outside it. */
export function initJournalSearch() {
  const box = $('journalSearch');
  if (!box) return;
  box.addEventListener('input', () => {
    query = box.value.trim();
    renderJournal();
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { box.value = ''; query = ''; renderJournal(); box.blur(); }
  });
}

function renderEntries(entries, list, readOnly, names, depth = 0) {
  entries.forEach(j => {
    const notes = notesFor(j);
    // The hidden box (R11) is the Narrator's alone, and Player view hides it too.
    const narratorOnly = !readOnly && !asPlayer();
    const c = document.createElement('div');
    c.className = 'card' + (j.open ? ' open' : '');
    c.dataset.entry = j.id;
    c.style.setProperty('--jdepth', depth);
    c.dataset.depth = depth;
    c.innerHTML = `
      <div class="cardhead">
        ${noteSvg}
        <span class="title">${esc(j.title || 'Untitled')}</span>
        ${notes.length ? `<span class="jcount" title="${notes.length} note${notes.length === 1 ? '' : 's'}">${notes.length}</span>` : ''}
        ${readOnly ? '' : visButton(j)}
        ${readOnly ? '' : `<button class="icobtn" data-a="del" title="Delete entry">${delSvg}</button>`}
      </div>
      <div class="cardbody">
        <input class="full" data-f="title" value="${esc(j.title)}" placeholder="Title" ${readOnly ? 'readonly' : ''}>
        ${readOnly ? '' : `
        <div class="jfolderpick">
          <label>Folder</label>
          <input data-f="folder" list="jfolders" value="${esc(j.folder || '')}"
            placeholder="${UNFILED}, or Act One/The Inn" maxlength="80" autocomplete="off">
          <datalist id="jfolders">
            ${names.filter(n => n !== UNFILED).map(n => `<option value="${esc(n)}"></option>`).join('')}
          </datalist>
        </div>`}
        <textarea data-f="body" placeholder="Write..." ${readOnly ? 'readonly' : ''}>${esc(j.body)}</textarea>
        ${readOnly ? '' : `
        <div class="jshare">
          <label>Share</label>
          ${shareButtons(j)}
          ${chatSyncing() ? `<button class="tbbtn" data-a="show" ${isShared(j) ? '' : 'disabled'}
            title="${isShared(j) ? `Pop it up now for ${esc(sharedWithParty(j) ? 'the party' : audienceLabel(j))}, and say so in the chat` : 'Share it first: Show pops it up for whoever it is shared with'}">Show</button>` : ''}
        </div>`}
        ${narratorOnly ? `
        <label class="jsecret" title="Only you see this. It is never sent to the room, shared or not.">
          <span>Narrator only</span>
          <textarea data-f="secret" rows="2" placeholder="Hidden notes: what the entry does not say">${esc(j.secret || '')}</textarea>
        </label>` : ''}
        <div class="jnotes"></div>
        <div class="jnoteadd">
          <input data-f="note" placeholder="Add a note…" maxlength="400">
          <button class="tbbtn" data-a="addnote">Note</button>
        </div>
        ${threadOn(j) ? `
        <div class="jthread">
          <label>Thread</label>
          <div class="jlines"></div>
          ${mayPost(j, poster()) ? `
          <div class="jlineadd">
            <input data-f="line" placeholder="Say something to the table…" maxlength="${THREAD_MAX_TEXT}">
            <button class="tbbtn" data-a="postline">Post</button>
          </div>` : ''}
        </div>` : ''}
      </div>`;

    c.querySelector('.cardhead').addEventListener('click', e => {
      if (e.target.closest('[data-a=vis]')) {
        reshare(j, () => toggleShown(j));
        return;
      }
      if (e.target.closest('[data-a=del]')) {
        if (confirm('Delete this entry?')) {
          state.journal = state.journal.filter(x => x !== j);
          forgetEntry(j.id);
          // Nor should a deleted entry go on being read as a handout.
          withdrawHandout(`journal-${j.id}`);
          renderJournal();
        }
        return;
      }
      j.open = !j.open; renderJournal();
    });

    const notesEl = c.querySelector('.jnotes');
    notes.forEach(n => notesEl.appendChild(noteRow(j, n)));
    threadBlock(j, c);

    const field = c.querySelector('[data-f=note]');
    const addNote = () => {
      const text = field.value.trim();
      if (!text) return;
      /* `at` orders notes from several people into one list; the clock text
         alone does not sort across midnight or across machines. */
      const note = { id: id(), who: speaker(), text, time: now(), at: Date.now() };
      field.value = '';
      j.open = true;
      if (j.fromRoom) {
        /* The narrator's entry, from the room: the note goes up under this
           player's own key and comes back on the snapshot like anyone's. */
        addRoomNote(j.id, note).then(done => {
          if (!done) { field.value = text; toast('That note did not reach the room. Are you still connected?'); }
        });
        return;
      }
      notesOf(j).push(note);
      renderJournal();
    };
    c.querySelector('[data-a=addnote]').addEventListener('click', addNote);
    field.addEventListener('keydown', e => { if (e.key === 'Enter') addNote(); });

    if (!readOnly) {
      c.querySelector('[data-f=title]').addEventListener('input', function () {
        j.title = this.value;
        c.querySelector('.title').textContent = this.value || 'Untitled';
      });
      c.querySelector('[data-f=body]').addEventListener('input', function () { j.body = this.value; });
      /* The Narrator's hidden box (R11). Kept on the entry as `secret`, which
         entryPayload (journalshare.js) never copies to the room. */
      c.querySelector('[data-f=secret]')?.addEventListener('input', function () {
        if (this.value.trim()) j.secret = this.value; else delete j.secret;
      });
      // Regroup only once the field is left, so the card is not torn out from
      // under the caret on every keystroke.
      c.querySelector('[data-f=folder]').addEventListener('change', function () {
        const v = this.value.trim();
        const path = cleanPath(v);
        if (path) j.folder = path; else delete j.folder;
        renderJournal();
      });
      c.querySelector('[data-f=share]').addEventListener('click', e => {
        const b = e.target.closest('[data-share]');
        if (b) reshare(j, () => setShare(j, b.dataset.share, b.dataset.name || ''));
      });
      c.querySelector('[data-a=show]')?.addEventListener('click', () => show(j));
    }

    /* Drag it onto another entry to file them together, onto a folder to join
       it, or back onto the list to take it out. A player files nothing: the
       journal is the narrator's. */
    if (!readOnly) {
      dragSource(c, j);
      dropTarget(c, () => ({ entryId: j.id }));
    }
    list.appendChild(c);
  });
}

/**
 * Change who can read an entry, by the toggle or the Share control.
 *
 * Hidden again: the room's copy is deleted, and the players' notes with it,
 * so the narrator's journal keeps those first. Moved off the party: the
 * phones' Handouts list is everyone's, so a handout of it is taken back too.
 */
function reshare(j, change) {
  const before = visibilityOf(j);
  const vis = change();
  if (vis === before) return renderJournal();
  const kept = vis === JOURNAL_NARRATOR ? foldRoomNotes(j) : 0;
  // The thread is kept the same way, and shown again if it is shared again.
  if (vis === JOURNAL_NARRATOR) foldRoomThread(j);
  if (vis !== JOURNAL_PARTY) withdrawHandout(`journal-${j.id}`);
  const title = j.title || 'That entry';
  toast(vis === JOURNAL_NARRATOR
    ? `${title} is yours alone again${kept ? `, and the table's ${kept} note${kept === 1 ? '' : 's'} kept here` : ''}`
    : `${title} is shared with ${vis === JOURNAL_PARTY ? 'the party' : audienceLabel(j)}`);
  // Who can read a thing should change when you say so, not in a few seconds.
  publishJournal({ now: true });
  renderJournal();
}

/**
 * Show: pop the entry up now for whoever it is shared with, and leave one
 * line in the chat. The party's goes through the room's handout popup, which
 * every phone and table already answers, and onto the Handouts list. One
 * player's goes on the entry's own room document, which only they can read,
 * because the room document and the Handouts list are read by everyone.
 */
async function show(j) {
  if (!isShared(j)) return toast('Share it first: Show pops it up for whoever it is shared with');
  if (!j.body?.trim() && !j.title?.trim()) return toast('There is nothing in this entry yet');
  const done = sharedWithParty(j)
    ? await shareHandout({ id: `journal-${j.id}`, title: j.title || 'Handout', body: j.body || '', popup: true })
    : await showEntry(j);
  if (!done) return toast('That did not reach the room. Are you still connected?');
  postNote({ charName: 'Narrator', label: 'Journal', text: showLine(j) });
}

/**
 * A whisper (S20): a new entry shared with one player, filed under Whispers
 * and Shown to them. Unlike Show, it leaves no line in the chat.
 */
export async function sendWhisper(uid, name, text) {
  const j = whisperEntry({ id: id(), uid, name, text });
  if (!j) return false;
  state.journal.unshift(j);
  renderJournal();
  const done = await showEntry(j);
  toast(done ? `Whispered to ${name || 'them'}` : 'That whisper did not reach the room. It is in the journal, under Whispers.');
  return done;
}

export function initJournal() {
  initJournalSearch();
  // The room's entries and notes arrive whenever somebody else acts.
  setJournalHook(renderJournal);
  $('journalAdd').onclick = () => {
    // Written out rather than left missing, so a saved file says what it means.
    state.journal.unshift({ id: id(), title: '', body: '', notes: [], open: true, visibility: JOURNAL_NARRATOR });
    renderJournal();
    $('journalList').querySelector('[data-f=title]')?.focus();
  };
}
