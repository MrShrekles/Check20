// Forge Pocket: the status line and the Changes panel.
//
// A thin bar across the top says, at a glance: signed in or not, how many files
// carry changes, whether they have reached the account or wait for signal, and
// whether the Forge is ready to use with no connection (a plane). Changes lists
// each file's changes with Discard, and Download as a file to carry by hand.
(function () {
    'use strict';
    const P = window.ForgePocket;
    if (!P) return;
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

    const bar = document.createElement('div');
    bar.id = 'pocketBar';
    bar.setAttribute('role', 'status');
    document.body.prepend(bar);
    document.body.classList.add('is-pocket');

    const panel = document.createElement('div');
    panel.id = 'pocketPanel';
    panel.className = 'pocket-panel hidden';
    document.body.appendChild(panel);

    // The phone menu (mobile.js) lists header buttons that are not hidden inline.
    for (const id of ['btnBackups', 'btnChanges']) { const b = document.getElementById(id); if (b) b.style.display = 'none'; }
    const remoteRow = document.getElementById('remoteToggle')?.closest('.settings-row');
    if (remoteRow) remoteRow.style.display = 'none';

    let offlineReady = false;
    let missing = 0;
    let built = 0;
    P.manifest().then(m => { built = m.built; draw(); }).catch(() => { });

    function line(s) {
        const bits = [];
        bits.push(s.signedIn ? `<span class="pk-ok" title="${esc(s.email)}">Signed in</span>` : '<button type="button" class="pk-btn" data-pk="signin">Sign in to keep changes safe</button>');
        if (s.files.length) {
            const n = s.files.reduce((t, f) => t + f.count, 0);
            bits.push(`<button type="button" class="pk-btn" data-pk="changes">${n} change${n === 1 ? '' : 's'} in ${s.files.length} file${s.files.length === 1 ? '' : 's'}</button>`);
        } else bits.push('<span>No changes yet</span>');
        if (s.uploading) bits.push('<span class="pk-wait">Uploading…</span>');
        else if (s.unsent) bits.push(`<span class="pk-wait">${s.online ? 'Saved on this phone, waiting to upload' : 'No signal: saved on this phone'}</span>`);
        else if (s.files.length && s.signedIn) bits.push('<span class="pk-ok">All uploaded</span>');
        if (offlineReady) bits.push('<span class="pk-ok" title="Every page and data file is kept on this device">Works offline</span>');
        else if (missing) bits.push(`<span class="pk-wait" title="Open Pocket once more with signal to finish">Not ready offline (${missing} files)</span>`);
        if (built) bits.push(`<span class="pk-dim">Data from ${esc(new Date(built).toLocaleDateString())}</span>`);
        return bits.join('<span class="pk-sep">·</span>');
    }

    function panelHtml(s) {
        return `
        <div class="pocket-card">
          <div class="pocket-head"><b>Pocket changes</b><button type="button" class="pk-btn" data-pk="close">Close</button></div>
          <p class="pk-dim">These wait for the PC. At home, open the Forge in a browser, Settings, Pocket inbox, and apply them. Until then the published site does not change.</p>
          ${s.error ? `<p class="pk-err">${esc(s.error)}</p>` : ''}
          ${s.notes.map(n => `<p class="pk-dim">${esc(n)}</p>`).join('')}
          ${s.files.length ? s.files.map(f => `
            <div class="pocket-row"><b>${esc(f.name)}</b><span>${f.count} change${f.count === 1 ? '' : 's'}</span>
              <span class="${f.sent ? 'pk-ok' : 'pk-wait'}">${f.sent ? 'Uploaded' : 'On this phone'}</span>
              <button type="button" class="pk-btn" data-pk="discard" data-file="${esc(f.name)}">Discard</button></div>`).join('')
            : '<p>No changes yet.</p>'}
          <div class="pocket-head"><button type="button" class="pk-btn" data-pk="download">Download my changes</button>
            ${s.signedIn ? '<button type="button" class="pk-btn" data-pk="signout">Sign out</button>' : ''}</div>
        </div>`;
    }

    function draw() {
        const s = P.status();
        bar.innerHTML = '<b class="pk-brand">Forge Pocket</b>' + line(s);
        if (!panel.classList.contains('hidden')) panel.innerHTML = panelHtml(s);
    }

    async function signIn() {
        const a = window.__arc;
        if (!a || !a.auth) return alert('Sign-in is still loading. Try again in a moment, with signal.');
        const provider = new a.GoogleAuthProvider();
        try { await a.signInWithPopup(a.auth, provider); }
        catch (e) {
            if (/popup/i.test(String(e && e.code))) return a.signInWithRedirect(a.auth, provider);
            alert('Could not sign in: ' + (e && e.message || e));
        }
    }

    document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('[data-pk]');
        if (!b) return;
        const act = b.dataset.pk;
        if (act === 'signin') return signIn();
        if (act === 'signout') { window.__arc?.signOut?.(window.__arc.auth); return; }
        if (act === 'changes') { panel.classList.remove('hidden'); return draw(); }
        if (act === 'close') { panel.classList.add('hidden'); return; }
        if (act === 'discard') {
            if (!confirm(`Throw away every Pocket change to ${b.dataset.file}?`)) return;
            P.discard(b.dataset.file);
            if (typeof reloadFile === 'function' && window.state && state.currentFile === b.dataset.file) reloadFile();
            return;
        }
        if (act === 'download') {
            const blob = new Blob([JSON.stringify(P.exportDrafts(), null, 1)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'forge-pocket-changes-' + new Date().toISOString().slice(0, 10) + '.json';
            a.click();
        }
    });

    // The service worker says when every file is kept for offline use.
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', e => {
            if (e.data && e.data.type === 'pocket-offline-ready') { offlineReady = true; missing = 0; draw(); }
            if (e.data && e.data.type === 'pocket-offline-missing') { offlineReady = false; missing = e.data.missing; draw(); }
        });
        // index.html registers sw.js itself (rewritten to this folder by the build).
        navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage({ type: 'pocket-check' })).catch(() => { });
    }

    P.onChange(draw);
    draw();
})();
