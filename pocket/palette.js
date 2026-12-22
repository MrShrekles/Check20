// ── COMMAND PALETTE (Ctrl+K) ─────────────────────────────────────────────────
// One box for files, entries and commands. Ranking: prefix match beats a match at
// the start of any word, which beats a substring match.

const PALETTE_COMMANDS = [
    { label: 'Save', run: () => saveFile() },
    { label: 'New entry', run: () => newEntry() },
    { label: 'Duplicate entry', run: () => duplicateEntry() },
    { label: 'Delete entry', run: () => deleteEntry(state.currentIndex) },
    { label: 'Undo', run: () => performUndo() },
    { label: 'Redo', run: () => performRedo() },
    { label: 'Alerts', run: () => openAlertsPage() },
    { label: 'Changes (commit data)', run: () => openChangesPanel() },
    { label: 'Backups', run: () => openBackups() },
    { label: 'Settings', run: () => openSettings() },
    { label: 'Toggle table view', run: () => { if (typeof tmToggle === 'function') tmToggle(state.fileType); } },
    { label: 'Home', run: () => goHome() },
    { label: 'Search file contents', run: () => openGlobalSearch() },
    { label: 'Find & replace across files', run: () => openReplaceDialog({ mode: 'text' }) },
    { label: 'Normalize spellings', run: () => openNormalizeDialog() },
    { label: 'Keyboard shortcuts', run: () => openShortcutHelp() },
    { label: 'Sort entries by name (this group)', run: () => sortEntriesByName() }
];

// Reorders the entries of the current group in place by name. Big diff, so it asks.
async function sortEntriesByName() {
    if (!state.currentFile || !state.data.length) return showToast('Open a file first', 'error');
    const gk = getGroupKey();
    const inGroup = e => state.currentGroup === 'All' || e[gk] === state.currentGroup;
    const slots = state.data.map((e, i) => inGroup(e) ? i : -1).filter(i => i >= 0);
    const ok = await confirm2(`Sort ${slots.length} entries by name? This reorders the file.`, 'Sort', 'btn-gold');
    if (!ok) return;
    const label = e => String(e.name || e.term || e.title || e.label || '');
    const sorted = slots.map(i => state.data[i]).sort((a, b) => label(a).localeCompare(label(b)));
    slots.forEach((slot, k) => { state.data[slot] = sorted[k]; });
    state.filteredData = getVisibleData();
    renderEntryList(); renderEditor(); markUnsaved();
}

function paletteScore(text, q) {
    const t = text.toLowerCase();
    if (t.startsWith(q)) return 0;
    if (t.split(/[^a-z0-9]+/).some(w => w.startsWith(q))) return 1;
    return t.includes(q) ? 2 : -1;
}

async function openPalette() {
    if (document.getElementById('paletteOverlay')) return;
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.id = 'paletteOverlay'; overlay.style.cssText = 'z-index:160;align-items:flex-start;padding-top:12vh;';
    overlay.innerHTML = `<div class="dialog-box" style="max-width:560px;width:92vw;max-height:70vh;display:flex;flex-direction:column;gap:6px;">
        <div class="dialog-title" style="margin:0;">Go to…</div>
        <input id="palInput" class="field-input" placeholder="File, entry or command" autocomplete="off" style="width:100%;box-sizing:border-box;">
        <div id="palList" role="listbox" style="overflow-y:auto;display:flex;flex-direction:column;gap:2px;"></div>
    </div>`;
    document.body.appendChild(overlay);
    const input = overlay.querySelector('#palInput'), list = overlay.querySelector('#palList');
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) overlay.remove(); });

    let entries = [];
    fetch('/api/index').then(r => r.json()).then(r => { if (Array.isArray(r)) { entries = r; render(); } }).catch(() => { });

    let rows = [], active = 0;
    function build(q) {
        const out = [];
        for (const f of state.files) {
            const s = Math.min(...[f.label || '', f.name].map(x => paletteScore(x, q)).filter(x => x >= 0), 9);
            if (!q || s < 9) out.push({ s: q ? s : 5, kind: 'File', text: f.label || f.name, sub: f.name, run: () => f.openWith ? (location.href = f.openWith) : openFile(f.name) });
        }
        for (const c of PALETTE_COMMANDS) {
            const s = paletteScore(c.label, q);
            if (!q || s >= 0) out.push({ s: q ? s : 6, kind: 'Command', text: c.label, sub: '', run: c.run });
        }
        if (q) for (const e of entries) {
            const s = paletteScore(e.name, q);
            if (s >= 0) out.push({ s, kind: 'Entry', text: e.name, sub: e.label, run: async () => { await openFile(e.file); if (state.currentFile === e.file) selectEntry(e.entryIndex); } });
        }
        return out.sort((a, b) => a.s - b.s || a.text.localeCompare(b.text)).slice(0, 50);
    }
    function render() {
        rows = build(input.value.trim().toLowerCase());
        active = Math.min(active, Math.max(0, rows.length - 1));
        list.innerHTML = rows.map((r, i) => `<div class="pal-row${i === active ? ' active' : ''}" role="option" data-i="${i}">
            <span class="pal-kind">${r.kind}</span><span class="pal-text">${escHtml(r.text)}</span><span class="pal-sub">${escHtml(r.sub)}</span></div>`).join('')
            || '<div class="mp-empty">Nothing matches.</div>';
        list.querySelector('.pal-row.active')?.scrollIntoView({ block: 'nearest' });
    }
    function choose(i) { const r = rows[i]; if (!r) return; overlay.remove(); r.run(); }

    input.addEventListener('input', () => { active = 0; render(); });
    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(rows.length - 1, active + 1); render(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); render(); }
        else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    });
    list.addEventListener('mousedown', e => { const row = e.target.closest('.pal-row'); if (row) { e.preventDefault(); choose(+row.dataset.i); } });
    render();
    input.focus();
}

document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});
