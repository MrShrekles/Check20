// ── CHANGES PANEL ────────────────────────────────────────────────────────────
// Shows which data files differ from the last git commit, summarised per entry,
// with a pre-written commit message and a one-click commit. It only ever commits
// the ticked data files and never pushes.
// With auto-commit on (server side, lib/autocommit.js) files the Forge saved commit on
// their own, so the button only counts files changed by something else.
const changesState = { available: false, files: [], branch: '', autoCommit: true, pending: [] };
let _changesTimer = null;

async function refreshChanges() {
    try {
        const [st, ac] = await Promise.all([fetch('/api/git/status'), fetch('/api/autocommit')].map(p => p.then(r => r.json())));
        changesState.available = !!st.available;
        changesState.files = st.files || [];
        changesState.branch = st.branch || '';
        changesState.autoCommit = ac.enabled !== false;
        changesState.pending = ac.pending || [];
    } catch (e) { changesState.available = false; }
    if (typeof syncToggle === 'function') syncToggle('autoCommitToggle', changesState.autoCommit);
    const btn = document.getElementById('btnChanges');
    if (!btn) return;
    btn.style.display = changesState.available ? '' : 'none';
    const waiting = changesState.autoCommit ? changesState.files.filter(f => !changesState.pending.includes(f.name)) : changesState.files;
    const n = waiting.length;
    btn.textContent = n ? `Changes (${n})` : 'Changes';
    btn.classList.toggle('btn-gold', n > 0);
    btn.classList.toggle('btn-ghost', n === 0);
    btn.title = !changesState.autoCommit ? 'Review data changes and commit them to git'
        : n ? `${n} file${n > 1 ? 's' : ''} changed outside the Forge. Review and commit them here.`
        : changesState.pending.length ? `Saved. ${changesState.pending.length} file${changesState.pending.length > 1 ? 's' : ''} will be committed to git on their own.`
        : 'Everything is saved and committed';
}
function refreshChangesSoon() { clearTimeout(_changesTimer); _changesTimer = setTimeout(refreshChanges, 1500); }

// "+2 ~5" style counts for one file's diff.
function changeCounts(d) {
    if (d.raw) return `${d.linesChanged} lines`;
    return [d.added.length && `+${d.added.length}`, d.removed.length && `-${d.removed.length}`, d.changed.length && `~${d.changed.length}`]
        .filter(Boolean).join(' ') || (d.moved ? 'reordered' : 'changed');
}
function changeNames(d) {
    if (d.raw) return [];
    return [...d.added, ...d.changed.map(c => c.name), ...d.removed.map(n => n + ' (removed)')];
}

function buildCommitMessage(selected, diffs) {
    if (!selected.length) return '';
    const head = 'Forge: ' + selected.map(f => `${f.name.replace(/[.]json$/, '')} (${changeCounts(diffs[f.name])})`).join(', ');
    const lines = selected.map(f => {
        const names = changeNames(diffs[f.name]);
        return `${f.name}: ${names.slice(0, 8).join(', ')}${names.length > 8 ? `, +${names.length - 8} more` : ''}`.replace(/: $/, '');
    });
    return head + '\n\n' + lines.join('\n');
}

async function openChangesPanel() {
    await refreshChanges();
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay'; overlay.style.zIndex = 130;
    const box = document.createElement('div');
    box.className = 'dialog-box';
    box.style.cssText = 'max-width:680px;width:90vw;max-height:85vh;display:flex;flex-direction:column;gap:8px;overflow:hidden;';
    box.innerHTML = `
        <div class="dialog-title">Changes <span style="font-weight:normal;opacity:.6;font-size:11px;">on branch <b>${escHtml(changesState.branch)}</b></span></div>
        ${changesState.branch && changesState.branch !== 'main'
            ? `<div style="font-size:11px;color:var(--text-muted);">Data commits will land on <b>${escHtml(changesState.branch)}</b>, not main.</div>` : ''}
        <div id="ch-list" style="overflow-y:auto;flex:1;min-height:0;font-size:12px;"><div class="mp-empty">Reading changes…</div></div>
        <textarea id="ch-msg" class="field-input" rows="6" style="width:100%;font-family:'Share Tech Mono',monospace;font-size:11px;" placeholder="Commit message"></textarea>
        <div class="dialog-actions">
            <button class="btn btn-ghost" id="ch-close">Close</button>
            <button class="btn btn-gold" id="ch-commit" disabled>Commit</button>
        </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const list = box.querySelector('#ch-list'), msg = box.querySelector('#ch-msg'), commitBtn = box.querySelector('#ch-commit');
    box.querySelector('#ch-close').onclick = () => overlay.remove();

    if (!changesState.files.length) { list.innerHTML = '<div class="mp-empty">No uncommitted data changes.</div>'; return; }

    const diffs = {};
    await Promise.all(changesState.files.map(async f => {
        try { diffs[f.name] = await (await fetch(`/api/git/diff/${encodeURIComponent(f.name)}`)).json(); }
        catch (e) { diffs[f.name] = { added: [], removed: [], changed: [], moved: 0 }; }
    }));
    list.innerHTML = changesState.files.map((f, i) => {
        const d = diffs[f.name];
        const names = changeNames(d);
        return `<label style="display:block;padding:7px 8px;border:1px solid var(--border);border-radius:3px;margin-bottom:5px;cursor:pointer;">
            <input type="checkbox" class="ch-cb" data-i="${i}" checked>
            <b>${escHtml(f.name)}</b> <span style="color:var(--text-muted);">${escHtml(changeCounts(d))}${d.isNew ? ' · new file' : ''}</span>
            ${names.length ? `<div style="color:var(--text-muted);font-size:10px;margin-top:3px;">${escHtml(names.slice(0, 8).join(', '))}${names.length > 8 ? '…' : ''}</div>` : ''}
        </label>`;
    }).join('');

    let edited = false;
    const selected = () => [...list.querySelectorAll('.ch-cb:checked')].map(cb => changesState.files[+cb.dataset.i]);
    const sync = () => {
        if (!edited) msg.value = buildCommitMessage(selected(), diffs);
        commitBtn.disabled = !selected().length || !msg.value.trim();
    };
    msg.addEventListener('input', () => { edited = true; sync(); });
    list.addEventListener('change', sync);
    sync();

    commitBtn.onclick = async () => {
        commitBtn.disabled = true;
        try {
            const r = await fetch('/api/git/commit', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ files: selected().map(f => f.name), message: msg.value })
            });
            const out = await r.json();
            if (out.error) throw new Error(out.error);
            showToast(`Committed ${out.commit}`, 'success');
            overlay.remove();
            refreshChanges();
        } catch (e) { showToast('Commit failed: ' + e.message, 'error'); commitBtn.disabled = false; }
    };
}

refreshChanges();
