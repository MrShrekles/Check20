// ── SHELL ACTIONS ────────────────────────────────────────────────────────────
// Entry actions that work the same for every editor: Duplicate, Move up/down,
// and the keyboard shortcut list. Editors can customise a duplicate through an
// optional editor.onDuplicate(copy) hook (e.g. progression items re-derive a slug).

const NAME_FIELDS = ['name', 'term', 'title', 'label'];

function duplicateEntry(idx = state.currentIndex) {
    const original = state.data[idx];
    if (!original) return;
    const copy = JSON.parse(JSON.stringify(original));
    const field = NAME_FIELDS.find(f => typeof copy[f] === 'string' && copy[f]);
    if (field) copy[field] = copy[field] + ' (copy)';
    EDITORS[state.fileType]?.onDuplicate?.(copy);
    state.data.splice(idx + 1, 0, copy);
    state.filteredData = getVisibleData();
    state.currentIndex = idx + 1;
    renderGroupSelector(); renderEntryList(); renderEditor(); markUnsaved(); updateStatus();
    showToast(`Duplicated "${original[field] || 'entry'}"`, 'success');
}

// Swaps with the nearest neighbour in the same group, so other groups stay put.
function moveEntry(idx = state.currentIndex, delta = 1) {
    const e = state.data[idx];
    if (!e) return;
    let j = idx + delta;
    while (j >= 0 && j < state.data.length && state.data[j]._group !== e._group) j += delta;
    if (j < 0 || j >= state.data.length) return;
    [state.data[idx], state.data[j]] = [state.data[j], state.data[idx]];
    state.filteredData = getVisibleData();
    state.currentIndex = j;
    renderEntryList(); renderEditor(); markUnsaved(); updateStatus();
    document.querySelector('.entry-row.active')?.scrollIntoView({ block: 'nearest' });
}

// Header buttons shared by every editor (called from renderEditor).
function shellHeaderButtons(index) {
    return `<button class="btn btn-ghost" onclick="moveEntry(${index},-1)" title="Move up (Alt+↑)" aria-label="Move entry up">${icon('arrow-up')}</button>
        <button class="btn btn-ghost" onclick="moveEntry(${index},1)" title="Move down (Alt+↓)" aria-label="Move entry down">${icon('arrow-down')}</button>
        <button class="btn btn-ghost" onclick="toggleEntryRaw()" title="Edit this entry as JSON" aria-label="Edit as JSON">{ }</button>
        <button class="btn btn-ghost" onclick="duplicateEntry(${index})" title="Duplicate this entry (Ctrl+D)">${icon('copy')}Duplicate</button>`;
}

// ── SHORTCUT HELP ────────────────────────────────────────────────────────────
const SHORTCUTS = [
    { area: 'File', keys: 'Ctrl+S', what: 'Save' },
    { area: 'File', keys: 'Ctrl+R', what: 'Reload the open file' },
    { area: 'Edit', keys: 'Ctrl+Z / Ctrl+Y', what: 'Undo / redo (when not typing in a field)' },
    { area: 'Edit', keys: 'Ctrl+D', what: 'Duplicate the open entry' },
    { area: 'Edit', keys: 'Alt+↑ / Alt+↓', what: 'Move the open entry up / down' },
    { area: 'Find', keys: 'Ctrl+K', what: 'Command palette: files, entries, actions' },
    { area: 'Find', keys: 'Ctrl+Shift+F', what: 'Search the contents of every file' },
    { area: 'Find', keys: 'Ctrl+Shift+H', what: 'Find & replace across files' },
    { area: 'Move', keys: '↑ / ↓', what: 'Select previous / next entry' },
    { area: 'Other', keys: 'Esc', what: 'Close the open dialog' },
    { area: 'Other', keys: '?', what: 'Show this list' }
];

function openShortcutHelp() {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.style.zIndex = 150;
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-label', 'Keyboard shortcuts');
    const areas = [...new Set(SHORTCUTS.map(s => s.area))];
    overlay.innerHTML = `<div class="dialog-box" style="max-width:480px;width:92vw;max-height:80vh;overflow:auto;">
        <div class="dialog-title">Keyboard shortcuts</div>
        ${areas.map(a => `<div style="margin:10px 0 4px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--text-muted);">${a}</div>
            ${SHORTCUTS.filter(s => s.area === a).map(s => `<div style="display:flex;gap:12px;padding:3px 0;font-size:12px;">
                <kbd style="min-width:130px;font-family:'Share Tech Mono',monospace;color:var(--accent-bright,#e8c060);">${escHtml(s.keys)}</kbd>
                <span>${escHtml(s.what)}</span></div>`).join('')}`).join('')}
        <div class="dialog-actions" style="margin-top:12px;"><button class="btn btn-ghost" id="sc-close">Close</button></div>
    </div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.querySelector('#sc-close').onclick = close;
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
    overlay.querySelector('#sc-close').focus();
}

document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
    if (inField) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateEntry(); return; }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveEntry(state.currentIndex, e.key === 'ArrowUp' ? -1 : 1); return; }
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openShortcutHelp(); }
});
