// ── RENAME PROPAGATION + FIND & REPLACE ──────────────────────────────────────
// One dialog for both. "link" mode keeps [Monster] links valid after a rename;
// "text" mode is plain cross-file find & replace (Ctrl+Shift+H). Matches are listed
// with before/after previews and nothing changes until Apply, and only for the
// ticked rows. The server does the writing (backups, version bookkeeping).

async function openReplaceDialog(cfg) {
    const link = cfg.mode === 'link';
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.style.zIndex = 140;
    const box = document.createElement('div');
    box.className = 'dialog-box';
    box.style.cssText = 'max-width:760px;width:92vw;max-height:85vh;display:flex;flex-direction:column;gap:8px;overflow:hidden;';
    box.innerHTML = `
        <div class="dialog-title">${link ? `Update links to [${escHtml(cfg.find)}]` : 'Find &amp; replace across files'}</div>
        ${link ? `<div style="font-size:11px;color:var(--text-muted);">Change <b>[${escHtml(cfg.find)}]</b> to <b>[${escHtml(cfg.replace)}]</b> in these places:</div>` : `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <input id="rp-find" class="field-input" placeholder="Find" style="flex:1;min-width:140px;">
            <input id="rp-repl" class="field-input" placeholder="Replace with" style="flex:1;min-width:140px;">
            <label style="font-size:11px;"><input type="checkbox" id="rp-case"> Match case</label>
            <label style="font-size:11px;"><input type="checkbox" id="rp-word"> Whole word</label>
        </div>`}
        <div id="rp-summary" style="font-size:11px;color:var(--text-muted);"></div>
        <div id="rp-list" style="overflow-y:auto;flex:1;min-height:0;font-size:12px;"></div>
        <div class="dialog-actions">
            <button class="btn btn-ghost" id="rp-close">Close</button>
            <button class="btn btn-gold" id="rp-apply" disabled>Apply</button>
        </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const $ = id => box.querySelector(id);
    const list = $('#rp-list'), summary = $('#rp-summary'), applyBtn = $('#rp-apply');
    $('#rp-close').onclick = () => overlay.remove();
    let items = [];

    const current = () => link
        ? { find: cfg.find, replace: cfg.replace }
        : { find: $('#rp-find').value, replace: $('#rp-repl').value, matchCase: $('#rp-case').checked, wholeWord: $('#rp-word').checked };

    async function scan() {
        const o = current();
        if (!o.find) { items = []; list.innerHTML = ''; summary.textContent = ''; applyBtn.disabled = true; return; }
        summary.textContent = 'Searching…';
        try {
            const r = await (await fetch(link ? '/api/references' : '/api/replace/scan', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o)
            })).json();
            if (r.error) throw new Error(r.error);
            items = r.items;
        } catch (e) { summary.textContent = 'Search failed: ' + e.message; return; }
        const files = new Set(items.map(i => i.file));
        summary.textContent = items.length ? `${items.length} match${items.length === 1 ? '' : 'es'} in ${files.size} file${files.size === 1 ? '' : 's'}` : 'No matches.';
        list.innerHTML = items.slice(0, 500).map((it, i) => `
            <label style="display:block;padding:6px 8px;border:1px solid var(--border);border-radius:3px;margin-bottom:4px;cursor:pointer;">
                <input type="checkbox" class="rp-cb" data-i="${i}" checked>
                <b>${escHtml(it.entryName)}</b> <span style="color:var(--text-muted);">· ${escHtml(it.file)} · ${escHtml(it.path)}</span>
                <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${escHtml(it.before)}</div>
                <div style="font-size:10px;margin-top:2px;">→ ${escHtml(it.after)}</div>
            </label>`).join('') + (items.length > 500 ? '<div class="mp-empty">Showing the first 500 matches.</div>' : '');
        sync();
    }
    const sync = () => { applyBtn.disabled = !list.querySelector('.rp-cb:checked'); };
    list.addEventListener('change', sync);

    applyBtn.onclick = async () => {
        const chosen = [...list.querySelectorAll('.rp-cb:checked')].map(cb => items[+cb.dataset.i]);
        if (!chosen.length) return;
        applyBtn.disabled = true;
        // Make sure the open file's pending edits are on disk first, so the server works on them.
        if (state.unsaved) await saveFile({ quiet: true });
        try {
            const r = await (await fetch(link ? '/api/references/replace' : '/api/replace/apply', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...current(), items: chosen.map(({ file, entryIndex, path }) => ({ file, entryIndex, path })) })
            })).json();
            if (r.error) throw new Error(r.error);
            showToast(`Updated ${r.applied} place${r.applied === 1 ? '' : 's'}`, 'success');
            overlay.remove();
            if (typeof qcInvalidateMonsterNames === 'function') qcInvalidateMonsterNames();
            await loadFileList();
            // The server wrote the open file too (and our own writes do not echo back), so reload it.
            if (state.currentFile && chosen.some(c => c.file === state.currentFile)) { state.unsaved = false; await openFile(state.currentFile); }
        } catch (e) { showToast('Update failed: ' + e.message, 'error'); applyBtn.disabled = false; }
    };

    if (link) await scan();
    else {
        let t = null;
        box.querySelectorAll('input').forEach(el => el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(scan, 300); }));
        $('#rp-find').focus();
    }
    document.addEventListener('keydown', function esc(e) {
        if (e.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', esc); }
    });
}

// A monster rename offers to repair the [Old] links that now point nowhere.
async function offerRenamePropagation(oldName, newName) {
    try {
        if (state.unsaved) await saveFile({ quiet: true });
        const r = await (await fetch('/api/references', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ find: oldName })
        })).json();
        if (!r.items || !r.items.length) return;
        const files = new Set(r.items.map(i => i.file)).size;
        showToast(`${r.items.length} link${r.items.length === 1 ? '' : 's'} point to [${oldName}] in ${files} file${files === 1 ? '' : 's'}`, 'info', {
            action: { label: 'Update', fn: () => openReplaceDialog({ mode: 'link', find: oldName, replace: newName }) }, duration: 12000
        });
    } catch (e) { /* offering is best-effort */ }
}

document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); openReplaceDialog({ mode: 'text' }); }
});
