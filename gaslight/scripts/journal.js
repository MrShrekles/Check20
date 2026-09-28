/* Session notes, handouts and lore.

   An entry is the narrator's: title, body, and a Hand out button that reads it
   into the chat log. Underneath it, anyone at the table can leave a note —
   what the party made of the thing, who they suspect, what they wrote down.
   Notes are attributed to whoever the chat's speaker box is set to, so a
   player's notes come from their character.

   In player mode the entry itself is read-only; the notes are not. */

import { state, id } from './state.js';
import { $, esc, toast, sendButton } from './dom.js';
import { postNote, now } from './chat.js';
import { isPlayerMode } from './session.js';

const noteSvg = '<svg width="12" height="12" viewBox="0 0 24 24" style="stroke:var(--gold-2);fill:none;stroke-width:1.6"><path d="M5 4h11l3 3v13H5z"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>';
const delSvg = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/></svg>';
const xSvg = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/** Who a note is from: the chat speaker, so players sign as their character. */
const speaker = () => $('speaker')?.value || (isPlayerMode() ? 'Player' : 'Narrator');

const notesOf = j => (j.notes ||= []);

function noteRow(j, n) {
  const row = document.createElement('div');
  row.className = 'jnote';
  row.innerHTML = `
    <div class="jnotehead">
      <b>${esc(n.who || 'Someone')}</b>
      <span>${esc(n.time || '')}</span>
      <button class="icobtn" data-a="delnote" title="Remove this note">${xSvg}</button>
    </div>
    <p>${esc(n.text)}</p>`;
  row.querySelector('[data-a=delnote]').addEventListener('click', () => {
    j.notes = notesOf(j).filter(x => x !== n);
    renderJournal();
  });
  return row;
}

/* Folders are a field on the entry, not a container holding it. Entries keep
   their order; the list is grouped for display only. An entry with no folder
   sits under "Unfiled", which is always last. Collapsed folders are remembered
   for the session but not saved: which drawers you had open is not table state. */
const UNFILED = 'Unfiled';
const collapsed = new Set();

/* What is being looked for. Not saved: a search is where you are, not what the
   table is. Folders answer "where did I put it"; search answers "what did I
   call it", and with thirty entries the second question is the common one. */
let query = '';

/** Does this entry match what is being looked for? Title, body and notes. */
function matches(j) {
  if (!query) return true;
  const q = query.toLowerCase();
  if (String(j.title || '').toLowerCase().includes(q)) return true;
  if (String(j.body || '').toLowerCase().includes(q)) return true;
  if (String(j.folder || '').toLowerCase().includes(q)) return true;
  return (j.notes || []).some(n => String(n.text || '').toLowerCase().includes(q));
}

/* A name no folder is using, for a pair that has just been grouped. The same
   rule the scene strip follows, so the two behave alike. */
function freshFolderName() {
  const taken = new Set(state.journal.map(folderOf));
  if (!taken.has('New folder')) return 'New folder';
  for (let n = 2; ; n++) if (!taken.has(`New folder ${n}`)) return `New folder ${n}`;
}

/**
 * An entry was dropped on something.
 *
 * On a folder it joins it; on another loose entry the two become a new folder;
 * on an entry already in one it joins that one rather than nesting. Dropped on
 * the list itself, it comes out. The same rules as the scene strip, because a
 * narrator should not have to learn filing twice.
 */
function dropOn(dragId, target) {
  const j = state.journal.find(x => x.id === dragId);
  if (!j) return;

  if (target.folder !== undefined) {
    if (target.folder === UNFILED) delete j.folder;
    else j.folder = target.folder;
  } else if (target.entryId && target.entryId !== dragId) {
    const onto = state.journal.find(x => x.id === target.entryId);
    if (!onto) return;
    const name = onto.folder || freshFolderName();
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
function renameFolder(from, to) {
  const next = String(to || '').trim();
  if (!next || next === from || from === UNFILED) return renderJournal();
  if (next === UNFILED) {
    // Typing "Unfiled" means taking them out, which is what that word means.
    for (const j of state.journal) if (folderOf(j) === from) delete j.folder;
  } else {
    for (const j of state.journal) if (folderOf(j) === from) j.folder = next;
  }
  if (collapsed.delete(from)) collapsed.add(next);
  renderJournal();
}

export const folderOf = j => String(j.folder || '').trim() || UNFILED;

/**
 * Every folder in use, in the order they first appear, with Unfiled last.
 *
 * First-appearance rather than alphabetical, so a narrator can put Act One
 * above Act Two — which alphabetical happens to get right and "Prologue,
 * Chapter 1, Chapter 2" gets badly wrong. Dragging a folder reorders the
 * entries under it, which is what makes this order something you can set.
 */
export function folderNames() {
  const seen = [];
  for (const j of state.journal) {
    const f = folderOf(j);
    if (!seen.includes(f)) seen.push(f);
  }
  const real = seen.filter(n => n !== UNFILED);
  return seen.includes(UNFILED) ? [...real, UNFILED] : real;
}

/** Move a whole folder above another, by moving the entries under it. */
function moveFolder(from, before) {
  if (from === before || from === UNFILED) return;
  const block = state.journal.filter(j => folderOf(j) === from);
  if (!block.length) return;
  const rest = state.journal.filter(j => folderOf(j) !== from);
  /* Dropped on Unfiled, a folder goes to the end: Unfiled is always last, so
     "before Unfiled" and "last" are the same place. */
  const at = before === UNFILED
    ? rest.length
    : rest.findIndex(j => folderOf(j) === before);
  const i = at < 0 ? rest.length : at;
  state.journal = [...rest.slice(0, i), ...block, ...rest.slice(i)];
  renderJournal();
}

export function renderJournal() {
  const list = $('journalList');
  const readOnly = isPlayerMode();
  list.innerHTML = '';

  const hits = state.journal.filter(matches);

  if (!state.journal.length) {
    list.innerHTML = '<div class="hint" style="text-align:center;padding:20px 0">The journal is empty. Session notes, handouts, and lore go here.</div>';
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
  const names = [...new Set(hits.map(folderOf))];
  const real = names.filter(n => n !== UNFILED).sort((x, y) => x.localeCompare(y));
  const ordered = names.includes(UNFILED) ? [...real, UNFILED] : real;
  const onlyUnfiled = ordered.length === 1 && ordered[0] === UNFILED;

  for (const name of ordered) {
    const inFolder = hits.filter(j => folderOf(j) === name);
    if (!onlyUnfiled) {
      const shut = !searching && collapsed.has(name);
      const head = document.createElement('div');
      head.className = 'jfolder' + (shut ? ' shut' : '');
      head.dataset.folder = name;
      const canEdit = !readOnly && name !== UNFILED;
      const editing = renaming === name;
      head.innerHTML = `
        <span class="jfcaret">${shut ? '▸' : '▾'}</span>
        <span class="jfname"${editing ? ' contenteditable="true" spellcheck="false"' : ''}>${esc(name)}</span>
        <span class="jfcount">${inFolder.length}</span>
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
    renderEntries(inFolder, list, readOnly, folderNames());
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
      if (target.folder !== undefined) moveFolder(dragFolder, target.folder);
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

function renderEntries(entries, list, readOnly, names) {
  entries.forEach(j => {
    const notes = notesOf(j);
    const c = document.createElement('div');
    c.className = 'card' + (j.open ? ' open' : '');
    c.dataset.entry = j.id;
    c.innerHTML = `
      <div class="cardhead">
        ${noteSvg}
        <span class="title">${esc(j.title || 'Untitled')}</span>
        ${notes.length ? `<span class="jcount" title="${notes.length} note${notes.length === 1 ? '' : 's'}">${notes.length}</span>` : ''}
        ${readOnly ? '' : `<button class="icobtn" data-a="del" title="Delete entry">${delSvg}</button>`}
      </div>
      <div class="cardbody">
        <input class="full" data-f="title" value="${esc(j.title)}" placeholder="Title" ${readOnly ? 'readonly' : ''}>
        ${readOnly ? '' : `
        <div class="jfolderpick">
          <label>Folder</label>
          <input data-f="folder" list="jfolders" value="${esc(j.folder || '')}"
            placeholder="${UNFILED}" maxlength="40" autocomplete="off">
          <datalist id="jfolders">
            ${names.filter(n => n !== UNFILED).map(n => `<option value="${esc(n)}"></option>`).join('')}
          </datalist>
        </div>`}
        <textarea data-f="body" placeholder="Write..." ${readOnly ? 'readonly' : ''}>${esc(j.body)}</textarea>
        ${readOnly ? '' : `
        <div class="gearacts">
          ${sendButton('Read this out: it goes to the chat log', 'data-a="hand"', 'Hand out')}
        </div>`}
        <div class="jnotes"></div>
        <div class="jnoteadd">
          <input data-f="note" placeholder="Add a note…" maxlength="400">
          <button class="tbbtn" data-a="addnote">Note</button>
        </div>
      </div>`;

    c.querySelector('.cardhead').addEventListener('click', e => {
      if (e.target.closest('[data-a=del]')) {
        if (confirm('Delete this entry?')) { state.journal = state.journal.filter(x => x !== j); renderJournal(); }
        return;
      }
      j.open = !j.open; renderJournal();
    });

    const notesEl = c.querySelector('.jnotes');
    notes.forEach(n => notesEl.appendChild(noteRow(j, n)));

    const field = c.querySelector('[data-f=note]');
    const addNote = () => {
      const text = field.value.trim();
      if (!text) return;
      notesOf(j).push({ id: id(), who: speaker(), text, time: now() });
      field.value = '';
      j.open = true;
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
      // Regroup only once the field is left, so the card is not torn out from
      // under the caret on every keystroke.
      c.querySelector('[data-f=folder]').addEventListener('change', function () {
        const v = this.value.trim();
        if (v) j.folder = v; else delete j.folder;
        renderJournal();
      });
      c.querySelector('[data-a=hand]').addEventListener('click', () => {
        if (!j.body?.trim() && !j.title?.trim()) return toast('There is nothing in this entry yet');
        postNote({ charName: 'Narrator', label: j.title || 'Handout', text: j.body || '' });
      });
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

export function initJournal() {
  initJournalSearch();
  $('journalAdd').onclick = () => {
    state.journal.unshift({ id: id(), title: '', body: '', notes: [], open: true });
    renderJournal();
    $('journalList').querySelector('[data-f=title]')?.focus();
  };
}
