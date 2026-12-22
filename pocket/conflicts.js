// ── DROPBOX CONFLICTED COPIES ────────────────────────────────────────────────
// Dropbox makes "<file> (Name's conflicted copy …).json" when two machines save at
// once. The server hides those from the file list and reports them; this shows a
// red banner (sidebar and dashboard) and a compare / set-aside dialog.

function conflictBannerHtml() {
    const list = state.conflicts || [];
    if (!list.length) return '';
    return list.map(c => `<div class="conflict-banner" data-conflict="${escAttr(c.name)}" role="button" tabindex="0">
        ${icon('triangle-alert', { size: 14 })} Dropbox made a conflicted copy of <b>${escHtml(c.original)}</b> <span>Review</span></div>`).join('');
}

document.addEventListener('click', e => {
    const b = e.target.closest('.conflict-banner');
    if (b) openConflictDialog(b.dataset.conflict);
});
document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const b = e.target.closest?.('.conflict-banner');
    if (b) openConflictDialog(b.dataset.conflict);
});

async function openConflictDialog(name) {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.style.zIndex = 140;
    overlay.innerHTML = `<div class="dialog-box" style="max-width:560px;width:92vw;max-height:80vh;overflow:auto;">
        <div class="dialog-title">Conflicted copy</div>
        <div class="dialog-text">Comparing <b>${escHtml(name)}</b> with the original.</div>
        <div id="cf-body" class="dialog-text">Reading…</div>
        <div class="dialog-actions">
            <button class="btn btn-ghost" id="cf-close">Close</button>
            <button class="btn btn-danger" id="cf-discard">Set copy aside</button>
        </div></div>`;
    document.body.appendChild(overlay);
    const body = overlay.querySelector('#cf-body');
    overlay.querySelector('#cf-close').onclick = () => overlay.remove();
    try {
        const d = await (await fetch('/api/conflicts/compare', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name })
        })).json();
        if (d.error) throw new Error(d.error);
        const names = a => a.slice(0, 12).map(escHtml).join(', ') + (a.length > 12 ? '…' : '');
        body.innerHTML = d.missingOriginal ? `The original ${escHtml(d.original)} no longer exists.` : `
            <div>Only in the copy: ${d.added.length ? names(d.added) : '<i>nothing</i>'}</div>
            <div>Only in the original: ${d.removed.length ? names(d.removed) : '<i>nothing</i>'}</div>
            <div>Different in both: ${d.changed.length ? names(d.changed.map(c => c.name)) : '<i>nothing</i>'}</div>
            <div style="margin-top:8px;opacity:.7;">If the copy has entries you need, add them to the original in the Forge, then set the copy aside.</div>`;
    } catch (e) { body.textContent = 'Could not compare: ' + e.message; }
    overlay.querySelector('#cf-discard').onclick = async () => {
        const ok = await confirm2(`Move ${name} into the backups folder? It will no longer appear as a conflict.`, 'Set aside', 'btn-danger');
        if (!ok) return;
        const r = await (await fetch('/api/conflicts/discard', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name })
        })).json();
        if (r.error) return showToast(r.error, 'error');
        showToast('Copy set aside in backups', 'success');
        overlay.remove();
        loadFileList();
    };
}
