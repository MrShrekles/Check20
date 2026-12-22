// ── NORMALIZE SPELLINGS ──────────────────────────────────────────────────────
// Lists values the vocabulary has replaced (Half Action -> Half-Action, retired
// rarities) across every data file, grouped by from -> to. Nothing is changed
// until Apply is pressed on the groups the user ticked.
async function openNormalizeDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.style.zIndex = 140;
    const box = document.createElement('div');
    box.className = 'dialog-box';
    box.style.cssText = 'max-width:640px;width:90vw;max-height:80vh;display:flex;flex-direction:column;gap:8px;overflow:hidden;';
    box.innerHTML = `
        <div class="dialog-title">Normalize spellings</div>
        <div id="norm-body" style="overflow-y:auto;flex:1;min-height:0;font-size:12px;"><div class="mp-empty">Scanning…</div></div>
        <div class="dialog-actions">
            <button class="btn btn-ghost" id="norm-close">Close</button>
            <button class="btn btn-gold" id="norm-apply" disabled>Apply selected</button>
        </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const body = box.querySelector('#norm-body');
    const applyBtn = box.querySelector('#norm-apply');
    box.querySelector('#norm-close').onclick = () => overlay.remove();

    let groups = [];
    try {
        const { items, error } = await (await fetch('/api/vocab-scan')).json();
        if (error) throw new Error(error);
        const map = new Map();
        for (const it of items) {
            const k = `${it.from}\u0000${it.to}`;
            if (!map.has(k)) map.set(k, { from: it.from, to: it.to, items: [] });
            map.get(k).items.push(it);
        }
        groups = [...map.values()];
    } catch (e) { body.textContent = 'Scan failed: ' + e.message; return; }

    if (!groups.length) { body.innerHTML = '<div class="mp-empty">Everything already uses the canonical spelling.</div>'; return; }
    body.innerHTML = groups.map((g, gi) => {
        const files = [...new Set(g.items.map(i => i.file))].join(', ');
        return `<label style="display:block;padding:8px;border:1px solid var(--border);border-radius:3px;margin-bottom:6px;cursor:pointer;">
            <input type="checkbox" class="norm-cb" data-gi="${gi}" checked>
            <b>${escHtml(g.from)}</b> → <b>${escHtml(g.to)}</b>
            <span style="color:var(--text-muted);"> · ${g.items.length}× in ${escHtml(files)}</span>
            <div style="color:var(--text-muted);font-size:10px;margin-top:3px;">${escHtml(g.items.slice(0, 6).map(i => i.entryName).join(', '))}${g.items.length > 6 ? '…' : ''}</div>
        </label>`;
    }).join('');
    const refresh = () => { applyBtn.disabled = !body.querySelector('.norm-cb:checked'); };
    body.addEventListener('change', refresh); refresh();

    applyBtn.onclick = async () => {
        const chosen = [...body.querySelectorAll('.norm-cb:checked')].flatMap(cb => groups[+cb.dataset.gi].items);
        if (!chosen.length) return;
        applyBtn.disabled = true;
        try {
            const r = await fetch('/api/vocab-fix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: chosen }) });
            const out = await r.json();
            if (out.error) throw new Error(out.error);
            showToast(`Normalized ${out.applied} value${out.applied === 1 ? '' : 's'}${out.skipped ? ` (${out.skipped} skipped, changed meanwhile)` : ''}`, 'success');
            overlay.remove();
            loadFileList();
            if (state.currentFile && chosen.some(i => i.file === state.currentFile) && !state.unsaved) openFile(state.currentFile);
        } catch (e) { showToast('Normalize failed: ' + e.message, 'error'); applyBtn.disabled = false; }
    };
}
